import os, tempfile, unittest
from datetime import date
from fastapi.testclient import TestClient

tmp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + tmp.name + "/test.db"
from app import app


class Workflow(unittest.TestCase):
    def test_accounts(self):
        a, b = TestClient(app), TestClient(app)
        self.assertEqual(a.get("/api/jobs").status_code, 401)
        creds = dict(email="first@example.com", password="test-password")
        self.assertEqual(a.post("/api/register", json=creds).status_code, 201)
        self.assertEqual(b.post("/api/register", json=creds).status_code, 409)
        b.post("/api/register", json={**creds, "email": "second@example.com"})
        job = dict(
            company="Test", role="Intern", applied=str(date.today()), status="Applied"
        )
        self.assertEqual(
            a.post("/api/jobs", json={**job, "company": " "}).status_code, 422
        )
        item = a.post("/api/jobs", json=job).json()
        path = "/api/jobs/" + str(item["id"])
        self.assertEqual(b.get("/api/jobs").json(), [])
        self.assertEqual(b.put(path, json=job).status_code, 404)
        self.assertEqual(b.delete(path).status_code, 404)
        job.update(status="Interview", interview="2027-01-02T11:30:00Z")
        self.assertEqual(a.put(path, json=job).json()["interview"], job["interview"])
        token = a.cookies.get("hiretrack_session")
        a.post("/api/logout")
        self.assertEqual(
            a.get(
                "/api/me", headers={"cookie": "hiretrack_session=" + token}
            ).status_code,
            401,
        )
        self.assertEqual(a.post("/api/login", json=creds).status_code, 200)
        self.assertEqual(a.get("/api/jobs").json()[0]["status"], "Interview")
        self.assertEqual(a.delete(path).status_code, 200)
        self.assertEqual(a.get("/api/jobs").json(), [])

    def test_match(self):
        c = TestClient(app)

        def submit(data):
            return c.post(
                "/api/match",
                files={"resume": ("test.txt", data)},
                data={"description": "Python SQL React C++"},
            )

        result = submit(b"Python C++").json()
        self.assertIn("c++", result["shared"])
        self.assertIn("react", result["missing"])
        self.assertEqual(submit(b"").status_code, 422)
        self.assertEqual(submit(b"x" * 2000001).status_code, 413)
