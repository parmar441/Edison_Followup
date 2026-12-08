import os

from flask import Flask, jsonify
from pymongo import MongoClient
from pymongo.errors import PyMongoError

app = Flask(__name__)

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


@app.route("/")
def hello():
    return "Hello World"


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


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))
