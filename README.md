# Edison Events

## Login page

Flask API (`app.py`) + React frontend (`frontend/`).

```
pip install -r requirements.txt
cd frontend && npm install && npm run build && cd ..
python app.py        # needs MONGODB_URI; http://localhost:5000
```

For frontend development, run `npm run dev` in `frontend/` (http://localhost:5173); it forwards `/api` to Flask on port 5000.

## Accounts and roles

- **Member**: sees Sabha topics, Thal and events (who attended, names only); can book Thal.
- **Kitchen Sevak**: sees only the Thal tab; approves Thal requests and is the only role that adds or edits the menu.
- **Admin**: everything else: events and attendance, members, users, Sabha topics, and approving Thal requests.

Once a Friday has an approved Thal, it is locked and no more Thals can be added for it.

Anyone can request a Thal without logging in at `/book`; they are added to the members list and an admin approves the request.

Accounts are managed by admins on the **Users** page. Ask a project maintainer for login details.
