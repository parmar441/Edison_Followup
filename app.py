import os

import click
from flask import Flask, jsonify, request, send_from_directory, session
from pymongo import MongoClient
from pymongo.errors import PyMongoError
from werkzeug.security import check_password_hash, generate_password_hash

FRONTEND_DIST = os.path.join(os.path.dirname(__file__), "frontend", "dist")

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


@app.route("/db")
def db_check():
    """Ping MongoDB and report whether the connection works."""
    try:
        client = get_client()
        client.admin.command("ping")
        return jsonify(status="ok", message="Connected to MongoDB",
                       databases=client.list_database_names())
    except (PyMongoError, RuntimeError) as exc:
        # Report the error type and a short message only; never echo the URI.
        app.logger.exception("MongoDB check failed")
        return jsonify(status="error", error=type(exc).__name__,
                       message=str(exc).split(",")[0][:200]), 503


def get_users():
    db_name = os.environ.get("MONGODB_DB", "edison_followup")
    return get_client()[db_name]["users"]


@app.post("/api/login")
def api_login():
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip().lower()
    password = str(data.get("password", ""))
    if not username or not password:
        return jsonify(error="Username and password are required."), 400
    try:
        user = get_users().find_one({"username": username})
    except (PyMongoError, RuntimeError):
        app.logger.exception("User lookup failed")
        return jsonify(error="Login is unavailable right now."), 503
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify(error="Invalid username or password."), 401
    session.clear()
    session["username"] = username
    return jsonify(username=username)


@app.post("/api/logout")
def api_logout():
    session.clear()
    return jsonify(ok=True)


@app.get("/api/me")
def api_me():
    if "username" not in session:
        return jsonify(error="Not logged in."), 401
    return jsonify(username=session["username"])


@app.cli.command("create-user")
@click.argument("username")
@click.password_option()
def create_user(username, password):
    """Create or update a user: flask --app app create-user NAME"""
    username = username.strip().lower()
    users = get_users()
    users.create_index("username", unique=True)
    users.update_one(
        {"username": username},
        {"$set": {"password_hash": generate_password_hash(password)}},
        upsert=True,
    )
    click.echo(f"User '{username}' saved.")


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
