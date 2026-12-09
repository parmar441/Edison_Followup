# Edison_Followup

## Login page

Flask API (`app.py`) + React frontend (`frontend/`).

```
pip install -r requirements.txt
cd frontend && npm install && npm run build && cd ..
python app.py        # needs MONGODB_URI; http://localhost:5000
```

For frontend development, run `npm run dev` in `frontend/` (http://localhost:5173); it forwards `/api` to Flask on port 5000.

## Accounts and roles

- **Member**: sees the Fridays schedule and events (who attended, names only); can request Thal.
- **Admin**: everything a member can, plus create/edit events, take attendance, manage members and users, edit Sabha topics, approve Thal requests.
- **Super admin**: everything an admin can, plus add/change the Thal menu.

Anyone can request a Thal without logging in at `/book`; they are added to the members list and an admin approves the request.

Accounts are managed by admins on the **Users** page. Ask a project maintainer for login details.
