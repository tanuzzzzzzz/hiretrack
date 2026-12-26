"""HireTrack API and static frontend."""

import io
import os
import secrets
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Literal

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, FastAPI, Form, HTTPException, Request, Response, UploadFile
from fastapi.staticfiles import StaticFiles
from pydantic import AwareDatetime, BaseModel, ConfigDict, EmailStr, Field
from pypdf import PdfReader
from sklearn.feature_extraction.text import TfidfVectorizer
from sqlalchemy import Column, Integer, String, Date, ForeignKey, create_engine, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, declarative_base

app = FastAPI(title="HireTrack")
engine = create_engine(os.getenv("DATABASE_URL", "sqlite:///hiretrack.db"))
Base = declarative_base()
key = os.getenv("JWT_SECRET") or secrets.token_hex(32)
hasher = PasswordHasher()
cookie = "hiretrack_session"


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String, unique=True, nullable=False)
    password = Column(String, nullable=False)
    version = Column(Integer, default=0)


class Job(Base):
    __tablename__ = "jobs"
    id = Column(Integer, primary_key=True)
    owner = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    company = Column(String)
    role = Column(String)
    location = Column(String)
    status = Column(String)
    applied = Column(Date)
    interview = Column(String)
    notes = Column(String)


Base.metadata.create_all(engine)


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class Application(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    company: str = Field(min_length=1, max_length=100)
    role: str = Field(min_length=1, max_length=120)
    location: str = Field(default="", max_length=100)
    status: Literal["Applied", "Interview", "Selected", "Rejected"]
    applied: date
    interview: AwareDatetime | None = None
    notes: str = Field(default="", max_length=5000)


class Record(Application):
    id: int


def database():
    with Session(engine) as db:
        yield db


def current(request: Request, db: Session = Depends(database)):
    try:
        payload = jwt.decode(request.cookies.get(cookie, ""), key, algorithms=["HS256"])
        user = db.get(User, int(payload["sub"]))
        if user and user.version == payload["v"]:
            return user
    except jwt.InvalidTokenError:
        pass
    raise HTTPException(401, "Please sign in again.")


def login(user, response):
    token = jwt.encode(
        {
            "sub": str(user.id),
            "v": user.version,
            "exp": datetime.now(timezone.utc) + timedelta(hours=12),
        },
        key,
        algorithm="HS256",
    )
    response.set_cookie(
        cookie,
        token,
        max_age=43200,
        httponly=True,
        samesite="strict",
        secure=os.getenv("HTTPS_ONLY") == "1",
    )
    return {"email": user.email}


@app.post("/api/register", status_code=201)
def register(data: Credentials, response: Response, db: Session = Depends(database)):
    user = User(email=data.email.lower(), password=hasher.hash(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "This email is registered. Sign in instead.")
    return login(user, response)


@app.post("/api/login")
def sign_in(data: Credentials, response: Response, db: Session = Depends(database)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if user:
        try:
            hasher.verify(user.password, data.password)
            return login(user, response)
        except VerifyMismatchError:
            pass
    raise HTTPException(401, "Check your email and password.")


@app.post("/api/logout")
def logout(response: Response, user=Depends(current), db: Session = Depends(database)):
    user.version += 1
    db.commit()
    response.delete_cookie(cookie)
    return {"ok": True}


@app.get("/api/me")
def me(user=Depends(current)):
    return {"email": user.email}


def owned(user):
    return select(Job).where(Job.owner == user.id)


def find(db, user, job_id):
    row = db.scalar(owned(user).where(Job.id == job_id))
    if not row:
        raise HTTPException(404, "Application not found.")
    return row


@app.get("/api/jobs", response_model=list[Record])
def jobs(user=Depends(current), db: Session = Depends(database)):
    return db.scalars(owned(user).order_by(Job.applied.desc(), Job.id.desc())).all()


@app.post("/api/jobs", response_model=Record, status_code=201)
def add(data: Application, user=Depends(current), db: Session = Depends(database)):
    job = Job(
        owner=user.id,
        **data.model_dump(exclude={"interview"}),
        interview=data.interview.isoformat() if data.interview else None,
    )
    db.add(job)
    db.commit()
    return job


@app.put("/api/jobs/{job_id}", response_model=Record)
def edit(
    job_id: int,
    data: Application,
    user=Depends(current),
    db: Session = Depends(database),
):
    job = find(db, user, job_id)
    for field, value in data.model_dump(exclude={"interview"}).items():
        setattr(job, field, value)
    job.interview = data.interview.isoformat() if data.interview else None
    db.commit()
    return job


@app.delete("/api/jobs/{job_id}")
def remove(job_id: int, user=Depends(current), db: Session = Depends(database)):
    db.delete(find(db, user, job_id))
    db.commit()
    return {"ok": True}


@app.post("/api/match")
def match(resume: UploadFile, description: str = Form(min_length=10, max_length=15000)):
    raw = resume.file.read(2_000_001)
    if len(raw) > 2_000_000:
        raise HTTPException(413, "Choose a file under 2 MB.")
    try:
        if raw.startswith(b"%PDF"):
            reader = PdfReader(io.BytesIO(raw))
            content = " ".join((page.extract_text() or "") for page in reader.pages[:5])
        else:
            content = raw.decode("utf-8")
        vectorizer = TfidfVectorizer(
            stop_words="english", token_pattern=r"(?u)\b[a-zA-Z][\w]*(?:\+\+|#)?"
        )
        cv, jd = vectorizer.fit_transform([content[:40000], description]).toarray()
        if not cv.any() or not jd.any():
            raise ValueError()
    except Exception:
        raise HTTPException(
            422, "Use a text-based PDF or UTF-8 TXT and a readable description."
        )
    terms = vectorizer.get_feature_names_out()
    ranked = [i for i in (-jd).argsort() if jd[i] > 0]
    return {
        "score": round(float(cv @ jd) * 100),
        "shared": [terms[i] for i in ranked if cv[i]][:10],
        "missing": [terms[i] for i in ranked if not cv[i]][:10],
    }


if Path("dist").is_dir():
    app.mount("/", StaticFiles(directory="dist", html=True))
