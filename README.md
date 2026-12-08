# Edison_Followup

## Login page

Flask API (`app.py`) + React frontend (`frontend/`).

```
pip install -r requirements.txt
cd frontend && npm install && npm run build && cd ..
flask --app app create-user <name> --password <password>   # needs MONGODB_URI
python app.py                                               # http://localhost:5000
```

For frontend development, run `npm run dev` in `frontend/` (http://localhost:5173); it forwards `/api` to Flask on port 5000.
