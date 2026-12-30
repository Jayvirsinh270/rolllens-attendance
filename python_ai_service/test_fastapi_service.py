"""
test_fastapi_service.py — Phase 2 FastAPI Service Tests
=======================================================
Verifies:
  1. App initialization & OpenAPI schema generation
  2. /health endpoint (PostgreSQL + MultiFaceEngine)
  3. /api/classes and /api/subjects lookup endpoints
  4. /api/classroom_face_scan validation & response shape
"""

import unittest
from fastapi.testclient import TestClient

from main import app


class TestFastAPIService(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client_cm = TestClient(app)
        cls.client = cls.client_cm.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_cm.__exit__(None, None, None)

    def test_01_openapi_docs(self):
        """Swagger/OpenAPI schema loads cleanly with all modular routers."""
        resp = self.client.get("/openapi.json")
        self.assertEqual(resp.status_code, 200)
        paths = resp.json().get("paths", {})
        self.assertIn("/health", paths)
        self.assertIn("/api/auth/login", paths)
        self.assertIn("/api/dashboard/stats", paths)
        self.assertIn("/api/classroom_face_scan", paths)
        self.assertIn("/api/classroom_face_scan/upload", paths)
        self.assertIn("/api/classroom_face_scan/rtsp", paths)
        self.assertIn("/api/students/register", paths)
        self.assertIn("/api/attendance/today/{class_id}", paths)
        self.assertIn("/api/attendance/report", paths)
        self.assertIn("/api/attendance/detention", paths)

    def test_02_health_endpoint(self):
        """Health endpoint confirms PostgreSQL and MultiFaceEngine are ready."""
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["database"]["connected"], f"DB error: {data['database']}")
        self.assertTrue(data["ai_engine"]["ready"], f"AI error: {data['ai_engine']}")
        self.assertEqual(data["status"], "ok")

    def test_03_lookup_endpoints(self):
        """Classes and subjects endpoints return valid JSON lists."""
        c_resp = self.client.get("/api/classes")
        self.assertEqual(c_resp.status_code, 200)
        self.assertTrue(c_resp.json()["success"])

        s_resp = self.client.get("/api/subjects")
        self.assertEqual(s_resp.status_code, 200)
        self.assertTrue(s_resp.json()["success"])

    def test_04_classroom_scan_empty_image_rejected(self):
        """Empty image payload returns clean 400 validation error."""
        resp = self.client.post(
            "/api/classroom_face_scan",
            json={"image": "", "class_id": 1, "save_attendance": False},
        )
        self.assertEqual(resp.status_code, 400)

    def test_05_dashboard_and_auth_validation(self):
        """Dashboard stats return 200 and invalid login returns 401."""
        dash = self.client.get("/api/dashboard/stats")
        self.assertEqual(dash.status_code, 200)
        self.assertTrue(dash.json()["success"])

        bad_login = self.client.post(
            "/api/auth/login",
            json={"email": "nobody@techmanjari.edu", "password": "wrong"},
        )
        self.assertEqual(bad_login.status_code, 401)


if __name__ == "__main__":
    unittest.main(verbosity=2)
