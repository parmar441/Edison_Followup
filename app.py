import os
import re
import time
from collections import defaultdict, deque
from datetime import date, datetime, timedelta, timezone
from functools import wraps

import click
from bson import ObjectId
from bson.errors import InvalidId
from flask import Flask, abort, jsonify, request, send_from_directory, session
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.errors import DuplicateKeyError, PyMongoError
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

FRONTEND_DIST = os.path.join(os.path.dirname(__file__), "frontend", "dist")

MEMBER = "member"
KITCHEN = "kitchen_sevak"  # sees only Thal; approves Thal requests; the only role that edits the menu
ADMIN = "admin"            # can do everything except edit the menu
ROLES = (MEMBER, KITCHEN, ADMIN)  # lowest to highest
ROLE_LEVEL = {MEMBER: 0, KITCHEN: 1, ADMIN: 2}
MIN_PASSWORD_LENGTH = 8

# Everyone logs in with a username and password: members use their email, admins and
# Kitchen Sevaks their first name. If this is set (OAuth client ID from Google Cloud Console),
# members can also use "Sign in with Google" with the same email.
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "").strip()

# Initial accounts created by `flask --app app seed-users`.
SEED_USERS = [
    ("Yogin Patel", ADMIN),
    ("Suhas Patel", ADMIN),
    ("Maulin Patel", ADMIN),
    ("Karan Patel", ADMIN),
    ("Kishan Patel", ADMIN),
    ("Mayur Pathak", KITCHEN),
]

app = Flask(__name__, static_folder=None)
app.config.update(
    SECRET_KEY=os.environ.get("SECRET_KEY") or os.urandom(32),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("RENDER") is not None,
)

_client = None


def get_client():
    """Create the MongoDB client once, on first use."""
    global _client
    if _client is None:
        uri = os.environ.get("MONGODB_URI")
        if not uri:
            raise RuntimeError("MONGODB_URI is not set")
        _client = MongoClient(uri, serverSelectionTimeoutMS=5000)
    return _client


def get_db():
    return get_client()[os.environ.get("MONGODB_DB", "edison_followup")]


def get_users():
    return get_db()["users"]


def ensure_indexes():
    db = get_db()
    db.users.create_index("username", unique=True)
    db.events.create_index([("date", DESCENDING)])
    db.members.create_index([("name", ASCENDING)])
    # One member per phone number (members without a phone are allowed).
    db.members.create_index("phone", unique=True, partialFilterExpression={"phone": {"$gt": ""}})
    db.fridays.create_index("date", unique=True)


# ---------- helpers ----------

def now():
    return datetime.now(timezone.utc)


def to_oid(value):
    try:
        return ObjectId(value)
    except (InvalidId, TypeError):
        abort(404)


def body():
    return request.get_json(silent=True) or {}


def text(data, key, required=False, max_len=200):
    value = str(data.get(key) or "").strip()[:max_len]
    if required and not value:
        abort(400, f"{key.capitalize()} is required.")
    return value


def check_new_password(password):
    if len(password) < MIN_PASSWORD_LENGTH:
        abort(400, f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")
    return generate_password_hash(password)


def normalize_username(value):
    """Lowercase usernames (members use their email, staff their first name).
    Phone numbers, used by older member logins, become bare digits (US +1 dropped)."""
    value = str(value or "").strip().lower()
    if re.fullmatch(r"[\d\s().+-]+", value) and any(c.isdigit() for c in value):
        digits = re.sub(r"\D", "", value)
        if len(digits) == 11 and digits.startswith("1"):
            digits = digits[1:]
        return digits
    return value


def public_user(u):
    return {"username": u["username"], "name": u.get("name", u["username"]), "role": u.get("role", MEMBER)}


def public_event(e):
    return {"id": str(e["_id"]), "name": e["name"], "date": e.get("date", ""),
            "location": e.get("location", ""), "description": e.get("description", ""),
            "created_by": e.get("created_by", ""), "present_count": len(e.get("present", []))}


MEMBER_FIELDS = ("name", "phone", "email", "location", "followup1", "followup2", "notes")
FOLLOWUP_FIELDS = ("followup1", "followup2")  # only admins fill these in
MEMBER_FIELD_MAX = {"notes": 1000, "followup1": 500, "followup2": 500}


def public_member(m, mine=False):
    return {"id": str(m["_id"]), **{f: m.get(f, "") for f in MEMBER_FIELDS}, "mine": mine}


def current_user():
    username = session.get("username")
    if not username:
        return None
    user = get_users().find_one({"username": username})
    if not user:
        session.clear()
    return user


def has_role(user, role):
    return ROLE_LEVEL.get(user.get("role"), 0) >= ROLE_LEVEL[role]


def login_required(role=MEMBER):
    """Require a logged-in user with at least the given role."""
    def decorator(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            user = current_user()
            if not user:
                return jsonify(error="Not logged in."), 401
            if not has_role(user, role):
                who = "admins and Kitchen Sevaks" if role == KITCHEN else "admins"
                return jsonify(error=f"Only {who} can do this."), 403
            request.user = user
            return view(*args, **kwargs)
        return wrapped
    return decorator


@app.before_request
def require_json_for_writes():
    # Browsers can't send cross-site JSON without a CORS preflight, so this blocks CSRF.
    if request.path.startswith("/api/") and request.method in ("POST", "PUT", "PATCH", "DELETE"):
        if not request.is_json:
            return jsonify(error="Expected a JSON request."), 415


@app.errorhandler(HTTPException)
def http_error(exc):
    if request.path.startswith("/api/"):
        return jsonify(error=exc.description), exc.code
    return exc


@app.errorhandler(PyMongoError)
def db_error(exc):
    app.logger.exception("Database error")
    return jsonify(error="The database is unavailable right now."), 503


# ---------- health ----------

@app.get("/api/health")
def health():
    """Report whether the app can reach the database. Reveals nothing else."""
    try:
        get_client().admin.command("ping")
        return jsonify(status="ok")
    except (PyMongoError, RuntimeError):
        app.logger.exception("Health check failed")
        return jsonify(status="error"), 503


# ---------- auth ----------

def start_session(user):
    session.clear()
    session["username"] = user["username"]
    return jsonify(public_user(user))


@app.get("/api/config")
def api_config():
    """Public settings the login page needs."""
    return jsonify(google_client_id=GOOGLE_CLIENT_ID)


@app.post("/api/login")
def api_login():
    """Username and password: members use their email, admins and Kitchen Sevaks their first name."""
    data = body()
    username = normalize_username(data.get("username"))
    password = str(data.get("password", ""))
    if not username or not password:
        return jsonify(error="Username and password are required."), 400
    user = get_users().find_one({"username": username})
    if not user or not check_password_hash(user.get("password_hash", ""), password):
        return jsonify(error="Invalid username or password."), 401
    return start_session(user)


def verified_google_email(credential):
    """Check a Google ID token from the sign-in button and return its verified email."""
    try:
        info = google_id_token.verify_oauth2_token(credential, google_requests.Request(), GOOGLE_CLIENT_ID)
    except ValueError:
        abort(401, "Google sign-in failed. Please try again.")
    if not info.get("email") or not info.get("email_verified"):
        abort(401, "Your Google account email is not verified.")
    return info["email"].strip().lower()


@app.post("/api/login/google")
def api_login_google():
    """Members sign in with the Google account that matches the email on their member record."""
    if not GOOGLE_CLIENT_ID:
        abort(404, "Google sign-in is not set up.")
    credential = str(body().get("credential", ""))
    if not credential:
        abort(400, "Missing Google sign-in details.")
    email = verified_google_email(credential)
    # If a family shares one email, the earliest member record is used.
    member = get_db().members.find_one({"email": email}, sort=[("_id", ASCENDING)])
    if not member:
        abort(403, f"{email} is not registered. Sign in with the Google account for the email you gave "
                   "when booking a Thal, or ask an admin to add it.")
    username = email  # same login as their email and password
    users = get_users()
    users.update_one({"username": username},
                     {"$setOnInsert": {"username": username, "name": member["name"], "role": MEMBER}}, upsert=True)
    user = users.find_one({"username": username})
    if user.get("role", MEMBER) != MEMBER:
        abort(403, "This is a staff account. Please log in with your username and password.")
    return start_session(user)


@app.post("/api/logout")
def api_logout():
    session.clear()
    return jsonify(ok=True)


@app.get("/api/me")
@login_required()
def api_me():
    return jsonify(public_user(request.user))


def my_member_record(user):
    """Find the logged-in user's own member record: by their phone (members log in with it,
    staff have it saved after their first booking), else by an exact, unique name match."""
    members = get_db().members
    if user.get("member_id"):  # set when the user adds or edits their own record
        member = members.find_one({"_id": user["member_id"]})
        if member:
            return member
    if "@" in user["username"]:  # members log in with their email
        member = members.find_one({"email": user["username"]}, sort=[("_id", ASCENDING)])
        if member:
            return member
    phone = user["username"] if user["username"].isdigit() else user.get("phone", "")
    if phone:
        member = members.find_one({"phone": phone})
        if member:
            return member
    name = user.get("name", "").strip()
    if name:
        matches = list(members.find({"name": re.compile(f"^{re.escape(name)}$", re.IGNORECASE)}).limit(2))
        if len(matches) == 1:
            return matches[0]
    return None


@app.get("/api/me/profile")
@login_required()
def api_my_profile():
    """The user's own name, phone and email, used to fill in the Thal booking form."""
    user = request.user
    member = my_member_record(user) or {}
    phone = member.get("phone") or (user["username"] if user["username"].isdigit() else user.get("phone", ""))
    email = member.get("email") or (user["username"] if "@" in user["username"] else "")
    return jsonify(name=member.get("name") or user.get("name", ""), phone=phone, email=email)


@app.post("/api/me/password")
@login_required()
def api_change_password():
    data = body()
    if not check_password_hash(request.user.get("password_hash", ""), str(data.get("current_password", ""))):
        return jsonify(error="Current password is incorrect."), 400
    new_hash = check_new_password(str(data.get("new_password", "")))
    get_users().update_one({"_id": request.user["_id"]}, {"$set": {"password_hash": new_hash}})
    return jsonify(ok=True)


# ---------- events and attendance (everyone views; admins manage) ----------

@app.get("/api/events")
@login_required()
def list_events():
    events = get_db().events.find().sort([("date", DESCENDING), ("_id", DESCENDING)])
    return jsonify([public_event(e) for e in events])


@app.post("/api/events")
@login_required(ADMIN)
def create_event():
    data = body()
    event = {"name": text(data, "name", required=True), "date": text(data, "date", required=True, max_len=10),
             "location": text(data, "location"), "description": text(data, "description", max_len=2000),
             "present": [], "created_by": request.user["username"], "created_at": now()}
    event["_id"] = get_db().events.insert_one(event).inserted_id
    return jsonify(public_event(event)), 201


@app.get("/api/events/<event_id>")
@login_required()
def get_event(event_id):
    event = get_db().events.find_one({"_id": to_oid(event_id)}) or abort(404, "Event not found.")
    present = set(event.get("present", []))
    if not has_role(request.user, ADMIN):
        # Members see only the names of who attended, no contact details.
        attended = get_db().members.find({"_id": {"$in": list(present)}}, {"name": 1}).sort("name", ASCENDING)
        return jsonify(event=public_event(event),
                       members=[{"id": str(m["_id"]), "name": m["name"], "present": True} for m in attended])
    members = [{**public_member(m), "present": m["_id"] in present}
               for m in get_db().members.find().sort("name", ASCENDING)]
    return jsonify(event=public_event(event), members=members)


@app.patch("/api/events/<event_id>")
@login_required(ADMIN)
def update_event(event_id):
    data = body()
    changes = {}
    for key, required, max_len in (("name", True, 200), ("date", True, 10),
                                   ("location", False, 200), ("description", False, 2000)):
        if key in data:
            changes[key] = text(data, key, required=required, max_len=max_len)
    if not changes:
        abort(400, "Nothing to update.")
    result = get_db().events.find_one_and_update({"_id": to_oid(event_id)}, {"$set": changes},
                                                  return_document=True)
    return jsonify(public_event(result or abort(404, "Event not found.")))


@app.delete("/api/events/<event_id>")
@login_required(ADMIN)
def delete_event(event_id):
    if not get_db().events.delete_one({"_id": to_oid(event_id)}).deleted_count:
        abort(404, "Event not found.")
    return jsonify(ok=True)


@app.put("/api/events/<event_id>/attendance/<member_id>")
@login_required(ADMIN)
def set_attendance(event_id, member_id):
    member_oid = to_oid(member_id)
    if not get_db().members.count_documents({"_id": member_oid}, limit=1):
        abort(404, "Member not found.")
    op = "$addToSet" if body().get("present") else "$pull"
    result = get_db().events.update_one({"_id": to_oid(event_id)}, {op: {"present": member_oid}})
    if not result.matched_count:
        abort(404, "Event not found.")
    return jsonify(ok=True)


# ---------- members (admins only) ----------

EMAIL_RE = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")


def clean_phone(value, required=False):
    """Return a 10-digit US phone number, or abort if it isn't one."""
    digits = re.sub(r"\D", "", str(value or ""))
    if len(digits) == 11 and digits.startswith("1"):
        digits = digits[1:]
    if not digits and not required:
        return ""
    if len(digits) != 10:
        abort(400, "Phone number must have 10 digits.")
    return digits


def clean_email(value, required=False):
    email = str(value or "").strip().lower()[:200]
    if not email and not required:
        return ""
    if not EMAIL_RE.fullmatch(email):
        abort(400, "Please enter a valid email address.")
    return email


def member_fields(data, allowed, partial=False):
    """Clean the allowed member fields from a request. With partial=True only the
    fields that were sent are returned (for edits); otherwise all of them are."""
    member = {}
    for f in allowed:
        if partial and f not in data:
            continue
        member[f] = text(data, f, max_len=MEMBER_FIELD_MAX.get(f, 200))
    if "name" in member and not member["name"]:
        abort(400, "Name is required.")
    if "phone" in member:
        member["phone"] = clean_phone(member["phone"])
    if "email" in member:
        member["email"] = clean_email(member["email"])
    return member


def member_from(data):
    return member_fields(data, MEMBER_FIELDS)


def starting_password(name):
    """Starting password for a new member login, built from MEMBER_PASSWORD_TEMPLATE
    (a private server setting; "{first}" is replaced with the first name)."""
    template = os.environ.get("MEMBER_PASSWORD_TEMPLATE", "")
    first = (name.split() or [""])[0]
    if "{first}" not in template or not first:
        return None
    # Not held to MIN_PASSWORD_LENGTH: short first names give short starting passwords.
    # Members are asked to change it; new passwords they choose must meet the minimum.
    return template.replace("{first}", first[:1].upper() + first[1:])


def ensure_member_login(member):
    """Give a member a login (username = their email) if they don't have one yet.

    Returns the starting password when a login was just created, otherwise None.
    Existing logins (and their passwords and roles) are never changed.
    """
    email = member.get("email")
    if not email:
        return None
    password = starting_password(member.get("name", ""))
    if not password:
        app.logger.warning("MEMBER_PASSWORD_TEMPLATE is not set; no login created for a member")
        return None
    result = get_users().update_one(
        {"username": email},
        {"$setOnInsert": {"username": email, "name": member["name"], "role": MEMBER,
                          "password_hash": generate_password_hash(password)}},
        upsert=True)
    return password if result.upserted_id else None


def save_member(write):
    try:
        return write()
    except DuplicateKeyError:
        abort(409, "A member with that phone number already exists.")


def link_member(user, member_id):
    """Remember which member record is the user's own, so it is still found if they change their phone."""
    get_users().update_one({"_id": user["_id"]}, {"$set": {"member_id": member_id}})


def my_member_id(user):
    member = my_member_record(user)
    return member["_id"] if member else None


# Everyone can see the members list and write notes on anyone.
# Admins add, edit and delete anyone, and are the only ones who fill in the follow-ups.
# Everyone else can add, edit and delete only their own record.

@app.get("/api/members")
@login_required()
def list_members():
    mine = my_member_id(request.user)
    return jsonify([public_member(m, m["_id"] == mine) for m in get_db().members.find().sort("name", ASCENDING)])


@app.get("/api/members/<member_id>")
@login_required()
def get_member(member_id):
    """One member's details plus the events they attended."""
    oid = to_oid(member_id)
    member = get_db().members.find_one({"_id": oid}) or abort(404, "Member not found.")
    events = get_db().events.find({"present": oid}, {"name": 1, "date": 1}).sort("date", DESCENDING)
    return jsonify(member=public_member(member, my_member_id(request.user) == oid),
                   events=[{"id": str(e["_id"]), "name": e["name"], "date": e.get("date", "")} for e in events])


@app.post("/api/members")
@login_required()
def create_member():
    user = request.user
    if has_role(user, ADMIN):
        member = member_from(body())
    else:
        if my_member_record(user):
            abort(409, "You are already in the members list. Edit your own details instead.")
        member = {**member_from(body()), **{f: "" for f in FOLLOWUP_FIELDS}}
    member["_id"] = save_member(lambda: get_db().members.insert_one(member)).inserted_id
    if has_role(user, ADMIN):
        ensure_member_login(member)
    else:
        link_member(user, member["_id"])
    return jsonify(public_member(member, not has_role(user, ADMIN))), 201


@app.patch("/api/members/<member_id>")
@login_required()
def update_member(member_id):
    user = request.user
    oid = to_oid(member_id)
    mine = my_member_id(user) == oid
    if has_role(user, ADMIN):
        allowed = MEMBER_FIELDS
    elif mine:
        allowed = tuple(f for f in MEMBER_FIELDS if f not in FOLLOWUP_FIELDS)
    else:
        allowed = ("notes",)
    data = body()
    if any(k in data for k in MEMBER_FIELDS if k not in allowed):
        abort(403, "Only admins can fill in follow-ups." if mine else
                   "You can only add notes to other members. Ask an admin to change their details.")
    changes = member_fields(data, allowed, partial=True)
    if not changes:
        abort(400, "Nothing to update.")
    result = save_member(lambda: get_db().members.find_one_and_update(
        {"_id": oid}, {"$set": changes}, return_document=True))
    if not result:
        abort(404, "Member not found.")
    if mine:
        link_member(user, oid)
    elif has_role(user, ADMIN):
        ensure_member_login(result)
    return jsonify(public_member(result, mine))


@app.delete("/api/members/<member_id>")
@login_required()
def delete_member(member_id):
    oid = to_oid(member_id)
    if not has_role(request.user, ADMIN) and my_member_id(request.user) != oid:
        abort(403, "You can only remove yourself from the members list.")
    if not get_db().members.delete_one({"_id": oid}).deleted_count:
        abort(404, "Member not found.")
    get_db().events.update_many({}, {"$pull": {"present": oid}})
    get_users().update_many({"member_id": oid}, {"$unset": {"member_id": ""}})
    return jsonify(ok=True)


# ---------- Fridays: Sabha topic or event, Thal bookings, menu and notes ----------

SCHEDULE_START = date(2026, 12, 11)  # first Friday
SCHEDULE_END = date(2027, 12, 31)
BOOKING_STATUSES = ("pending", "approved", "rejected")


def schedule_dates():
    d = SCHEDULE_START
    while d <= SCHEDULE_END:
        yield d.isoformat()
        d += timedelta(days=7)


def friday_or_404(day):
    if day not in set(schedule_dates()):
        abort(404, "That date is not a scheduled Friday.")
    return day


def display_name(b, raw):
    """Booking name; when two different people share it, add the last 4 phone digits."""
    name = b["name"]
    same = {x["username"] for x in raw if x["name"].lower() == name.lower()}
    if len(same) > 1 and b["username"].isdigit():
        name = f"{name} (…{b['username'][-4:]})"
    return name


def thal_status(doc):
    """open (nobody yet), requested (waiting for approval) or approved (not available any more)."""
    active = [b for b in (doc or {}).get("bookings", []) if b["status"] != "rejected"]
    if any(b["status"] == "approved" for b in active):
        return "approved"
    return "requested" if active else "open"


def booker_emails(docs):
    """Email for every booked phone number, for the staff view."""
    phones = {b["username"] for d in docs if d for b in d.get("bookings", [])}
    found = get_db().members.find({"phone": {"$in": list(phones)}}, {"phone": 1, "email": 1})
    return {m["phone"]: m.get("email", "") for m in found}


def my_booking_keys(user):
    """Bookings are stored under the booker's phone number; a user's own bookings are those
    under their username, their member record's phone, or that they requested."""
    keys = {user["username"]}
    member = my_member_record(user)
    if member and member.get("phone"):
        keys.add(member["phone"])
    return keys


def public_friday(day, doc, user, emails=None, keys=None):
    """Admins and Kitchen Sevaks see every booking (with the booker's email) and the notes.
    Members only see the status color, plus the bookings they made themselves."""
    is_approver = has_role(user, KITCHEN)
    keys = keys or my_booking_keys(user)
    doc = doc or {}
    raw = doc.get("bookings", [])
    bookings = []
    for b in raw:
        mine = b["username"] in keys or b.get("requested_by") in keys
        if not (is_approver or mine):
            continue
        bookings.append({"id": b["id"], "name": display_name(b, raw), "status": b["status"], "mine": mine,
                         "booked_by": b.get("booked_by", b["username"]) if is_approver else None,
                         "email": (emails or {}).get(b["username"], "") if is_approver else None})
    result = {"date": day, "topic": doc.get("topic", ""), "topic_description": doc.get("topic_description", ""),
              "event": doc.get("event", ""), "event_description": doc.get("event_description", ""),
              "menu": doc.get("menu", ""), "thal_status": thal_status(doc), "bookings": bookings}
    if is_approver:
        result["notes"] = doc.get("notes", "")
    return result


def friday_response(day):
    doc = get_db().fridays.find_one({"date": day})
    emails = booker_emails([doc]) if has_role(request.user, KITCHEN) else {}
    return jsonify(public_friday(day, doc, request.user, emails))


def is_locked(doc):
    """A Friday is locked (not available) once any Thal for it has been approved."""
    return thal_status(doc) == "approved"


def add_thal_booking(day, data, booked_by, requested_by=None):
    """Register the person in the members list (or reuse them by phone) and add a pending Thal request."""
    name = text(data, "name", required=True)
    phone = clean_phone(data.get("phone"), required=True)
    email = clean_email(data.get("email"), required=True)
    if is_locked(get_db().fridays.find_one({"date": day})):
        abort(409, "This Friday is not available. A Thal is already approved for it.")

    members = get_db().members
    member = members.find_one({"phone": phone})
    if not member:
        member = {"name": name, "phone": phone, "email": email, "notes": ""}
        try:
            members.insert_one(member)
        except DuplicateKeyError:  # someone with this phone was added at the same moment
            member = members.find_one({"phone": phone})
    elif not member.get("email"):
        members.update_one({"_id": member["_id"]}, {"$set": {"email": email}})

    existing = get_db().fridays.find_one({"date": day}) or {}
    if any(b["username"] == phone and b["status"] != "rejected" for b in existing.get("bookings", [])):
        abort(409, f"{member['name']} has already requested Thal for this Friday.")
    # The phone number is used as the username so it matches the member's future login.
    booking = {"id": str(ObjectId()), "username": phone, "name": member["name"], "status": "pending",
               "booked_by": booked_by, "requested_at": now()}
    if requested_by:
        booking["requested_by"] = requested_by
    get_db().fridays.update_one({"date": day}, {"$push": {"bookings": booking}}, upsert=True)
    return member, ensure_member_login(member)


@app.get("/api/fridays")
@login_required()
def list_fridays():
    docs = {d["date"]: d for d in get_db().fridays.find()}
    emails = booker_emails(docs.values()) if has_role(request.user, KITCHEN) else {}
    keys = my_booking_keys(request.user)
    return jsonify([public_friday(day, docs.get(day), request.user, emails, keys) for day in schedule_dates()])


@app.patch("/api/fridays/<day>")
@login_required(KITCHEN)
def update_friday(day):
    friday_or_404(day)
    data = body()
    changes = {}
    admin_fields = ("topic", "topic_description", "event", "event_description")
    if any(k in data for k in admin_fields) and not has_role(request.user, ADMIN):
        abort(403, "Only admins can change the Sabha topic or event.")
    for key in admin_fields:
        if key in data:
            changes[key] = text(data, key, max_len=200 if key in ("topic", "event") else 500)
    if "notes" in data:  # admins and Kitchen Sevaks
        changes["notes"] = text(data, "notes", max_len=500)
    if "menu" in data:
        if request.user.get("role") != KITCHEN:
            abort(403, "Only Kitchen Sevaks can change the menu.")
        menu = text(data, "menu", max_len=500)
        if menu and thal_status(get_db().fridays.find_one({"date": day})) != "approved":
            abort(400, "The menu can be added once a Thal is approved for this Friday.")
        changes["menu"] = menu
    if not changes:
        abort(400, "Nothing to update.")
    get_db().fridays.update_one({"date": day}, {"$set": changes}, upsert=True)
    return friday_response(day)


@app.post("/api/fridays/<day>/thal")
@login_required()
def request_thal(day):
    friday_or_404(day)
    user = request.user
    if day < date.today().isoformat() and not has_role(user, KITCHEN):
        abort(400, "This Friday has already passed.")
    data = body()
    member, _ = add_thal_booking(day, data, booked_by=user.get("name", user["username"]), requested_by=user["username"])
    # Staff logins have no phone; remember it the first time they book for themselves.
    if (not user["username"].isdigit() and not user.get("phone")
            and member["name"].strip().lower() == user.get("name", "").strip().lower()):
        get_users().update_one({"_id": user["_id"]}, {"$set": {"phone": member["phone"]}})
    return friday_response(day), 201


@app.put("/api/fridays/<day>/thal/<booking_id>")
@login_required(KITCHEN)
def decide_thal(day, booking_id):
    friday_or_404(day)
    status = body().get("status")
    if status not in BOOKING_STATUSES:
        abort(400, "Status must be pending, approved or rejected.")
    result = get_db().fridays.update_one(
        {"date": day, "bookings.id": booking_id},
        {"$set": {"bookings.$.status": status, "bookings.$.decided_by": request.user["username"],
                  "bookings.$.decided_at": now()}})
    if not result.matched_count:
        abort(404, "Booking not found.")
    return friday_response(day)


@app.delete("/api/fridays/<day>/thal/<booking_id>")
@login_required()
def cancel_thal(day, booking_id):
    friday_or_404(day)
    match = {"id": booking_id}
    if not has_role(request.user, KITCHEN):
        # Members can only cancel requests that are theirs or that they made.
        keys = list(my_booking_keys(request.user))
        match["$or"] = [{"username": {"$in": keys}}, {"requested_by": {"$in": keys}}]
    result = get_db().fridays.update_one({"date": day}, {"$pull": {"bookings": match}})
    if not result.modified_count:
        abort(404, "Booking not found.")
    return friday_response(day)


# ---------- public Thal booking (no login) ----------

_booking_log = defaultdict(deque)
PUBLIC_BOOKINGS_PER_HOUR = 10


def too_many_bookings():
    """Simple per-IP limit so the public form can't be spammed."""
    ip = (request.headers.get("X-Forwarded-For") or request.remote_addr or "").split(",")[0].strip()
    log, cutoff = _booking_log[ip], time.time() - 3600
    while log and log[0] < cutoff:
        log.popleft()
    if len(log) >= PUBLIC_BOOKINGS_PER_HOUR:
        return True
    log.append(time.time())
    return False


@app.get("/api/public/fridays")
def public_fridays():
    """Upcoming Fridays with their Thal status only (no names) and any event that replaces Sabha."""
    today = date.today().isoformat()
    docs = {d["date"]: d for d in get_db().fridays.find(
        {"date": {"$gte": today}}, {"date": 1, "event": 1, "bookings.status": 1})}
    return jsonify([{"date": day, "thal_status": thal_status(docs.get(day)), "event": docs.get(day, {}).get("event", "")}
                    for day in schedule_dates() if day >= today])


@app.post("/api/public/thal")
def public_book_thal():
    data = body()
    day = friday_or_404(str(data.get("date", "")))
    if day < date.today().isoformat():
        abort(400, "This Friday has already passed.")
    if too_many_bookings():
        abort(429, "Too many requests. Please try again later.")
    member, new_password = add_thal_booking(day, data, booked_by="Online form")
    result = {"ok": True, "date": day, "name": member["name"]}
    if new_password:  # only shown once, to the person who just signed up
        result["login"] = {"username": member["email"], "password": new_password}
    return jsonify(result), 201


# ---------- users (admins only) ----------

def role_from(data):
    role = data.get("role", MEMBER)
    if role not in ROLES:
        abort(400, "Role must be member, kitchen_sevak or admin.")
    return role


@app.get("/api/users")
@login_required(ADMIN)
def list_users():
    return jsonify([public_user(u) for u in get_users().find().sort("name", ASCENDING)])


@app.post("/api/users")
@login_required(ADMIN)
def create_user_api():
    data = body()
    username = normalize_username(text(data, "username", required=True, max_len=50))
    if not (re.fullmatch(r"[a-z0-9._-]+", username) or EMAIL_RE.fullmatch(username)):
        abort(400, "Username must be an email address or a name made of letters, numbers, dots, dashes and underscores.")
    user = {"username": username, "name": text(data, "name", required=True), "role": role_from(data),
            "password_hash": check_new_password(str(data.get("password", "")))}
    try:
        get_users().insert_one(user)
    except DuplicateKeyError:
        abort(409, "That username is already taken.")
    return jsonify(public_user(user)), 201


@app.patch("/api/users/<username>")
@login_required(ADMIN)
def update_user(username):
    data = body()
    changes = {}
    if "name" in data:
        changes["name"] = text(data, "name", required=True)
    if "role" in data:
        if username == request.user["username"] and data["role"] != ADMIN:
            abort(400, "You can't remove your own admin access.")
        changes["role"] = role_from(data)
    if data.get("password"):
        changes["password_hash"] = check_new_password(str(data["password"]))
    if not changes:
        abort(400, "Nothing to update.")
    result = get_users().find_one_and_update({"username": username}, {"$set": changes},
                                             return_document=True)
    return jsonify(public_user(result or abort(404, "User not found.")))


@app.delete("/api/users/<username>")
@login_required(ADMIN)
def delete_user(username):
    if username == request.user["username"]:
        abort(400, "You can't delete your own account.")
    if not get_users().delete_one({"username": username}).deleted_count:
        abort(404, "User not found.")
    return jsonify(ok=True)


# ---------- CLI ----------

@app.cli.command("create-user")
@click.argument("username")
@click.option("--name", help="Full name shown in the app.")
@click.option("--role", type=click.Choice(ROLES), default=ADMIN, show_default=True)
@click.password_option()
def create_user(username, name, role, password):
    """Create or update a user: flask --app app create-user NAME --password PW"""
    username = normalize_username(username)
    ensure_indexes()
    get_users().update_one(
        {"username": username},
        {"$set": {"name": name or username, "role": role,
                  "password_hash": generate_password_hash(password)}},
        upsert=True,
    )
    click.echo(f"User '{username}' saved as {role}.")


@app.cli.command("seed-users")
@click.option("--password-template", prompt=True, hide_input=True,
              help='Starting password; "{first}" is replaced with the first name.')
@click.option("--reset-passwords", is_flag=True, help="Also reset existing users' passwords.")
def seed_users(password_template, reset_passwords):
    """Create the initial admin and Kitchen Sevak accounts. New accounts get the starting
    password; existing accounts keep theirs unless --reset-passwords is given."""
    ensure_indexes()
    for name, role in SEED_USERS:
        first = name.split()[0]
        username = first.lower()
        update = {"$set": {"name": name, "role": role}}
        password = {"password_hash": generate_password_hash(password_template.replace("{first}", first))}
        if reset_passwords:
            update["$set"].update(password)
        else:
            update["$setOnInsert"] = password
        result = get_users().update_one({"username": username}, update, upsert=True)
        status = "created" if result.upserted_id else "updated"
        click.echo(f"{status:8} {username:10} {role:10} {name}")


@app.cli.command("create-member-logins")
@click.option("--remove-phone-logins", is_flag=True,
              help="Also delete the old member logins whose username is a phone number.")
def create_member_logins(remove_phone_logins):
    """Give every member with an email a login (username = email), if they don't have one yet."""
    ensure_indexes()
    created = 0
    for member in get_db().members.find({"email": {"$gt": ""}}, sort=[("_id", ASCENDING)]):
        if ensure_member_login(member):
            created += 1
            click.echo(f"created login for {member['name']}")
    click.echo(f"{created} login(s) created.")
    if remove_phone_logins:
        removed = get_users().delete_many({"role": MEMBER, "username": {"$regex": r"^\d+$"}}).deleted_count
        click.echo(f"{removed} old phone-number login(s) removed.")


# ---------- frontend ----------

@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def frontend(path):
    """Serve the built React app; unknown paths fall back to index.html."""
    if path.startswith("api/"):
        return jsonify(error="Not found."), 404
    if path and os.path.isfile(os.path.join(FRONTEND_DIST, path)):
        return send_from_directory(FRONTEND_DIST, path)
    if not os.path.isfile(os.path.join(FRONTEND_DIST, "index.html")):
        return "Frontend not built. Run: cd frontend && npm install && npm run build", 503
    return send_from_directory(FRONTEND_DIST, "index.html")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))
