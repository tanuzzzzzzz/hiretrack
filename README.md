# HireTrack

Track applications from submission to offer, schedule interviews, and compare a résumé with a job description. The demo opens with 12 fictional applications so you can explore the dashboard before creating an account.

**React · Tailwind CSS · Recharts · FastAPI · SQLAlchemy · PostgreSQL**

[Run locally](#run-locally) · [React dashboard](main.jsx) · [FastAPI routes](app.py) · [API tests](test_app.py)

![HireTrack demo dashboard with fictional applications](dashboard.png)

## Run locally

With Git, Python 3.12 and Node.js 24 installed, run these commands on macOS or Linux. The local version uses SQLite.

```sh
git clone https://github.com/tanuzzzzzzz/hiretrack.git
cd hiretrack
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
python -m uvicorn app:app
```

Open [HireTrack](http://localhost:8000) or the [interactive API docs](http://localhost:8000/docs). For hot reload, run `npm run dev` in a second terminal with the API running. Vite proxies /api to port 8000.

## Try the demo

Changes to demo records reset when the page reloads.

1. Click **Interviews** to filter the applications list. Open a record, adjust the interview time and save.
2. Open **Calendar** and select the event. Export the saved time as an ICS file, then import it into your calendar for a 30-minute reminder. Events last one hour. Changing a job out of Interview clears its scheduled time.
3. Open **Resume match**. Upload a sample TXT file containing “Python SQL React” and enter “Python SQL Docker” as the job description. Docker appears as a missing term.
4. Choose **Sign in → Create account** for an empty, persistent workspace. Demo entries stay separate.

## Run with PostgreSQL

Install Docker with Compose. From the project folder, generate two local secrets on macOS or Linux and start both services.

```sh
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
export JWT_SECRET="$(openssl rand -hex 32)"
docker compose up --build
```

Open [localhost:8000](http://localhost:8000). Keep the same database password when reusing the volume. For repeated starts, store both values in an untracked local .env file. Changing the JWT secret ends existing sessions.

## Design decisions

- **One origin.** FastAPI serves the production React build. Passwords are hashed with Argon2, and a signed JWT travels in an HttpOnly, SameSite=Strict cookie. Signing out invalidates all sessions for that account.
- **Private records.** Each list, update and delete query is scoped to the signed-in user. A user cannot edit another user's record by changing its ID.
- **Dates and times.** Application dates use calendar days. Interview timestamps include a time zone and display in the browser's local time. The chart counts applications by submission date. Status cards show current counts.
- **Explainable matching.** The server extracts text from up to five PDF pages or a UTF-8 TXT file, then compares TF-IDF vectors using cosine similarity. It lists up to ten shared and missing terms. This measures wording overlap, cannot interpret synonyms or scanned PDFs, and does not estimate interview odds. HireTrack does not store the uploaded resume or description.
- **Reminders.** Calendar export uses a VALARM. Import the event in a compatible calendar to receive alerts. There is no background email service or two-way sync.

## Tests

```sh
python -m unittest -v
```

The API tests use an isolated temporary database. They cover registration, duplicate email handling, login, session revocation, record ownership, editing, deletion, input validation and resume matching.

## Before public deployment

Use HTTPS, set HTTPS_ONLY=1 and a persistent random JWT_SECRET, and supply DATABASE_URL in postgresql+psycopg format. Without JWT_SECRET the local server generates a new key at startup. Add request limits, rate limiting and sandboxed PDF processing before accepting public uploads. This portfolio build creates tables on startup and does not yet include migrations or password recovery.
