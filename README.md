# Edison Events

A web app for the Edison Sabha: weekly Sabha topics, Thal bookings for each Friday, events with attendance, and member accounts.

- **Backend:** Flask JSON API ([app.py](app.py)) with MongoDB
- **Frontend:** React + Vite ([frontend/](frontend/)), served by Flask after it is built
- **Hosting:** Render ([render.yaml](render.yaml)); pushes to `main` deploy automatically

## Project layout

```
app.py                    Flask API, CLI commands, and serving of the built frontend
requirements.txt          Python dependencies
render.yaml               Render service definition
scripts/
  deploy.sh               Commit, push, and (optionally) trigger a Render deploy
  set-render-env.sh       Upload private settings to Render
frontend/
  public/logo.png         Logo and favicon
  src/
    main.jsx, App.jsx     Entry point; tabs and routing by role
    index.css             Theme and styles
    pages/                One file per screen (Sabha, Thal, Events, Members, Users, login, public /book)
    components/           Shared UI (calendar, Thal sheet, pop-ups, dialogs, name menu, icons)
    lib/                  API client, roles, date/phone formatting, data hooks
```

## Running locally

Needs Python 3.12+, Node 22+, and a MongoDB connection string in `MONGODB_URI`.

```
pip install -r requirements.txt
cd frontend && npm install && npm run build && cd ..
python app.py             # http://localhost:5000
```

For frontend work, run `npm run dev` in `frontend/` (http://localhost:5173); it forwards `/api` to Flask on port 5000.

Private settings (database, accounts) are kept outside git. Ask a project maintainer for them.

## Roles

| Role | Can do |
|---|---|
| **Member** | Log in with their email. See Sabha topics, events (attendee names only) and the Thal calendar (status colors only); book Thal; see and cancel their own requests. See the members sheet, write notes on anyone, and add, edit or remove their own record |
| **Kitchen Sevak** | Logs in with their first name. Thal tab only: see who booked (tap a name for their email), approve requests, write notes, and add the menu once a Thal is approved |
| **Admin** | Logs in with their first name. Everything except the menu: Sabha topics and events, Thal approvals and notes, events and attendance, members (including Follow-up 1 and 2), users |

## How Thal booking works

- Every Friday from Dec 11, 2026 to Dec 31, 2027 can be booked, by logged-in users or by anyone at `/book`.
- People who book are added to the members list and get a login: their email as username and the starting password.
- Several people can request the same Friday. Once one request is approved, the Friday turns red ("Not available") and no more requests can be added.
- Admins can mark a week as having an event (no Sabha that Friday). Events without a Thal are highlighted so someone can book one.
- Admins and Kitchen Sevaks see a sheet with columns for date, names, menu and notes, edited in place.

## Logging in

Everyone logs in with a username and password. Members use their email; admins and Kitchen Sevaks use their first name.
New logins start with the password set by `MEMBER_PASSWORD_TEMPLATE` (`{first}` becomes the first name), and anyone
can change it from the menu under their name. If `GOOGLE_CLIENT_ID` is set, members can also use "Sign in with Google"
with the same email.

## Admin commands

```
flask --app app create-user USERNAME --name "Full Name" --role admin
flask --app app seed-users            # creates the initial admin and Kitchen Sevak accounts
flask --app app create-member-logins  # gives every member with an email a login (add --remove-phone-logins to drop old phone-number logins)
```
