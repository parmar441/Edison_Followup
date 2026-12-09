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
| **Member** | Sign in with Google. See Sabha topics, events (attendee names only) and the Thal calendar (status colors only); book Thal; see and cancel their own requests |
| **Kitchen Sevak** | Username and password. Thal tab only: see who booked (tap a name for their email), approve requests, write notes, and add the menu once a Thal is approved |
| **Admin** | Username and password. Everything except the menu: Sabha topics and events, Thal approvals and notes, events and attendance, members, users |

## How Thal booking works

- Every Friday from Dec 11, 2026 to Dec 31, 2027 can be booked, by logged-in users or by anyone at `/book`.
- People who book are added to the members list and can then sign in with the Google account for the email they gave.
- Several people can request the same Friday. Once one request is approved, the Friday turns red ("Not available") and no more requests can be added.
- Admins can mark a week as having an event (no Sabha that Friday). Events without a Thal are highlighted so someone can book one.
- Admins and Kitchen Sevaks see a sheet with columns for date, names, menu and notes, edited in place.

## Google sign-in for members

Members sign in with Google; their Google email must match the email on their member record.
To turn it on, create an OAuth client ID in Google Cloud Console (type *Web application*, with the site's address,
e.g. `https://edison-followup.onrender.com`, and `http://localhost:5000` under *Authorized JavaScript origins*)
and set it as `GOOGLE_CLIENT_ID` on the server. Until then, members log in with their phone number and password.

## Admin commands

```
flask --app app create-user USERNAME --name "Full Name" --role admin
flask --app app seed-users            # creates the initial admin and Kitchen Sevak accounts
flask --app app create-member-logins  # gives every member with a phone number a login
```
