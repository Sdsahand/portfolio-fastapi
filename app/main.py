"""Portfolio backend: serves the resume site and a validated contact API."""
import os
import secrets
import smtplib
import sqlite3
import time
from collections import defaultdict, deque
from contextlib import closing
from email.message import EmailMessage
from pathlib import Path

from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, Header, HTTPException, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field

load_dotenv()

BASE_DIR = Path(__file__).parent
DB_PATH = os.getenv("DB_PATH", "messages.db")
ADMIN_TOKEN = os.getenv("ADMIN_TOKEN", "")
if not ADMIN_TOKEN:
    # No token configured: create a random one for this run and show it once.
    ADMIN_TOKEN = secrets.token_urlsafe(16)
    print(f"\n  Admin panel: http://127.0.0.1:8000/admin\n  Admin token: {ADMIN_TOKEN}\n", flush=True)
RATE_LIMIT = int(os.getenv("RATE_LIMIT", "5"))              # requests
RATE_WINDOW = int(os.getenv("RATE_WINDOW_SECONDS", "600"))  # per window

app = FastAPI(title="Portfolio API", version="1.0.0")


# ---------- database ----------
def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with closing(get_db()) as conn, conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )


init_db()


# ---------- validation ----------
class ContactIn(BaseModel):
    model_config = {"str_strip_whitespace": True}

    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    message: str = Field(min_length=10, max_length=2000)
    hp_trap: str = ""  # honeypot: real users never fill this hidden field


# ---------- rate limiting (in memory, per IP) ----------
_hits: dict[str, deque] = defaultdict(deque)


def client_ip(request: Request) -> str:
    # Behind a proxy (Render, Fly, ...) the real IP is in X-Forwarded-For.
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def check_rate_limit(ip: str) -> None:
    now = time.monotonic()
    hits = _hits[ip]
    while hits and now - hits[0] > RATE_WINDOW:
        hits.popleft()
    if len(hits) >= RATE_LIMIT:
        raise HTTPException(status_code=429, detail="Too many requests")
    hits.append(now)


# ---------- email (optional) ----------
def send_email(data: ContactIn) -> None:
    host = os.getenv("SMTP_HOST")
    if not host:
        return  # email is optional; messages are always stored in the DB
    try:
        msg = EmailMessage()
        msg["Subject"] = f"New portfolio message from {data.name}"
        msg["From"] = os.getenv("SMTP_USER", "")
        msg["To"] = os.getenv("MAIL_TO", os.getenv("SMTP_USER", ""))
        msg["Reply-To"] = data.email
        msg.set_content(f"Name: {data.name}\nEmail: {data.email}\n\n{data.message}")
        with smtplib.SMTP(host, int(os.getenv("SMTP_PORT", "587")), timeout=10) as s:
            s.starttls()
            s.login(os.getenv("SMTP_USER", ""), os.getenv("SMTP_PASSWORD", ""))
            s.send_message(msg)
    except Exception as exc:  # never let email problems break the request
        print(f"Email sending failed: {exc}")


# ---------- routes ----------
@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/api/contact", status_code=201)
def create_contact(data: ContactIn, request: Request, background: BackgroundTasks) -> dict:
    if data.hp_trap:  # bot detected: pretend success, store nothing
        return {"ok": True}
    check_rate_limit(client_ip(request))
    with closing(get_db()) as conn, conn:
        conn.execute(
            "INSERT INTO messages (name, email, message) VALUES (?, ?, ?)",
            (data.name, data.email, data.message),
        )
    background.add_task(send_email, data)
    return {"ok": True}


# ---------- admin ----------
_failed_logins: dict[str, deque] = defaultdict(deque)
MAX_FAILED_LOGINS = 10


def require_admin(request: Request, token: str) -> None:
    """Check the admin token; block an IP after too many wrong guesses."""
    ip = client_ip(request)
    fails = _failed_logins[ip]
    now = time.monotonic()
    while fails and now - fails[0] > RATE_WINDOW:
        fails.popleft()
    if len(fails) >= MAX_FAILED_LOGINS:
        raise HTTPException(status_code=429, detail="Too many failed attempts")
    if not secrets.compare_digest(token.encode(), ADMIN_TOKEN.encode()):
        fails.append(now)
        raise HTTPException(status_code=401, detail="Invalid or missing X-Admin-Token")


@app.get("/admin", include_in_schema=False)
def admin_page() -> FileResponse:
    # The page itself is public HTML; the data behind it is protected by the token.
    return FileResponse(
        BASE_DIR / "static" / "admin.html",
        headers={"X-Robots-Tag": "noindex, nofollow"},
    )


@app.get("/api/messages")
def list_messages(request: Request, x_admin_token: str = Header(default="")) -> list[dict]:
    require_admin(request, x_admin_token)
    with closing(get_db()) as conn:
        rows = conn.execute("SELECT * FROM messages ORDER BY id DESC LIMIT 200").fetchall()
    return [dict(r) for r in rows]


@app.delete("/api/messages/{message_id}", status_code=204)
def delete_message(
    message_id: int, request: Request, x_admin_token: str = Header(default="")
) -> Response:
    require_admin(request, x_admin_token)
    with closing(get_db()) as conn, conn:
        deleted = conn.execute("DELETE FROM messages WHERE id = ?", (message_id,)).rowcount
    if not deleted:
        raise HTTPException(status_code=404, detail="Message not found")
    return Response(status_code=204)


# Static site goes last so it never shadows the API routes.
app.mount("/", StaticFiles(directory=BASE_DIR / "static", html=True), name="site")
