import os
import sys
import unittest
import numpy as np
import cv2
import json
import base64

# Add current directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import database
import face_recognition_service as fr_service
from app import app

class TestStudentFaceSystem(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        app.config["TESTING"] = True
        cls.client = app.test_client()
        database.init_db()

    def setUp(self):
        self.client = app.test_client()

    def create_dummy_face_image(self, filename="test_face.jpg"):
        """
        Creates a synthetic test image with a recognizable face pattern (eyes, nose, mouth)
        that OpenCV Haar Cascade or face detector can detect.
        """
        img = np.full((300, 300, 3), 220, dtype=np.uint8)
        
        # Face Oval
        cv2.ellipse(img, (150, 150), (90, 120), 0, 0, 360, (180, 150, 130), -1)
        # Eyes
        cv2.circle(img, (120, 120), 12, (50, 50, 50), -1)
        cv2.circle(img, (180, 120), 12, (50, 50, 50), -1)
        # Eyeballs
        cv2.circle(img, (120, 120), 5, (255, 255, 255), -1)
        cv2.circle(img, (180, 120), 5, (255, 255, 255), -1)
        # Nose
        cv2.line(img, (150, 135), (150, 165), (100, 80, 70), 3)
        cv2.line(img, (150, 165), (140, 170), (100, 80, 70), 3)
        # Mouth
        cv2.ellipse(img, (150, 195), (35, 12), 0, 0, 180, (60, 60, 180), 4)

        test_path = os.path.join(os.path.dirname(__file__), filename)
        cv2.imwrite(test_path, img)
        return test_path, img

    def test_01_database_operations(self):
        """Test database student registration, query and entry recording."""
        dummy_encoding = [0.05] * 128
        student_id = database.add_student(
            name="Test Student",
            enrollment_number="TEST999",
            image_path="uploads/test.jpg",
            face_encoding_list=dummy_encoding,
            class_id=1
        )
        self.assertIsNotNone(student_id)

        # Retrieve student
        student = database.get_student_by_enrollment("TEST999")
        self.assertIsNotNone(student)
        self.assertEqual(student["name"], "Test Student")

        # Record entry
        entry_id = database.record_face_entry(
            student_id=student_id,
            scan_date="2026-08-12",
            scan_time="06:30 PM",
            status="DONE",
            confidence=98.5
        )
        self.assertIsNotNone(entry_id)

        # Check today scan
        existing = database.check_today_scan_entry(student_id, "2026-08-12")
        self.assertIsNotNone(existing)
        self.assertEqual(existing["status"], "DONE")

        # Cleanup
        database.delete_student(student_id)

    def test_02_face_service_128d_embedding(self):
        """Test 128-d embedding extraction and similarity calculation."""
        test_path, img = self.create_dummy_face_image("face1.jpg")
        
        # Test embedding generation directly on synthetic face
        embedding = fr_service.generate_face_encoding_from_bgr(img, enforce_single_face=False)
        self.assertEqual(len(embedding), 128)
        
        # Test self-similarity is 1.0 (identical vector)
        similarity_self = fr_service.compute_cosine_similarity(embedding, embedding)
        self.assertAlmostEqual(similarity_self, 1.0, places=3)

        # Cleanup
        if os.path.exists(test_path):
            os.remove(test_path)

    def test_03_api_stats_and_routes(self):
        """Test Flask GET routes."""
        resp = self.client.get("/", follow_redirects=True)
        self.assertEqual(resp.status_code, 200)

        resp = self.client.get("/login")
        self.assertEqual(resp.status_code, 200)

        # Login as teacher to access protected routes
        self.client.post("/login", json={
            "email": "teacher@school.edu",
            "password": "password123"
        })

        resp = self.client.get("/scanner")
        self.assertEqual(resp.status_code, 200)

        resp = self.client.get("/students")
        self.assertEqual(resp.status_code, 200)

        resp = self.client.get("/api/stats")
        self.assertEqual(resp.status_code, 200)
        data = json.loads(resp.data)
        self.assertTrue(data["success"])
        self.assertIn("total_students", data["stats"])

    def test_04_duplicate_enrollment_prevention(self):
        """Test registering same enrollment number fails with 400."""
        test_path, img = self.create_dummy_face_image("face_dup.jpg")

        with open(test_path, "rb") as f:
            resp1 = self.client.post("/register", data={
                "name": "Original Student",
                "enrollment_number": "EN_DUP_TEST",
                "class_id": 1,
                "image": (f, "face_dup.jpg")
            }, content_type="multipart/form-data")

        # Re-register same enrollment
        with open(test_path, "rb") as f:
            resp2 = self.client.post("/register", data={
                "name": "Duplicate Student",
                "enrollment_number": "EN_DUP_TEST",
                "class_id": 1,
                "image": (f, "face_dup.jpg")
            }, content_type="multipart/form-data")

        self.assertEqual(resp2.status_code, 400)
        data2 = json.loads(resp2.data)
        self.assertFalse(data2["success"])
        self.assertIn("already registered", data2["message"].lower())

        # Cleanup student
        stud = database.get_student_by_enrollment("EN_DUP_TEST")
        if stud:
            database.delete_student(stud["id"])
        if os.path.exists(test_path):
            os.remove(test_path)

    def test_05_teacher_login_and_logout(self):
        """Test Teacher authentication, session persistence, and logout."""
        # 1. Invalid login attempt
        resp = self.client.post("/login", json={
            "email": "invalid@teacher.com",
            "password": "wrongpassword"
        })
        self.assertEqual(resp.status_code, 401)
        data = json.loads(resp.data)
        self.assertFalse(data["success"])

        # 2. Valid login attempt
        resp = self.client.post("/login", json={
            "email": "teacher@school.edu",
            "password": "password123"
        })
        self.assertEqual(resp.status_code, 200)
        data = json.loads(resp.data)
        self.assertTrue(data["success"])
        self.assertEqual(data["teacher"]["email"], "teacher@school.edu")

        # 3. Access protected teacher dashboard with session
        resp = self.client.get("/teacher/dashboard")
        self.assertEqual(resp.status_code, 200)
        self.assertIn(b"My Class", resp.data)

        # 4. Logout
        resp = self.client.get("/logout", follow_redirects=True)
        self.assertEqual(resp.status_code, 200)
        self.assertIn(b"Logged out successfully", resp.data)

    def test_06_teacher_class_students_management(self):
        """Test teacher viewing their class registered students and filtering."""
        # Cleanup pre-existing test student if any
        prev = database.get_student_by_enrollment("BCA_TEST_101")
        if prev:
            database.delete_student(prev["id"])

        # Register a test student in class 1
        dummy_encoding = [0.05] * 128
        student_id = database.add_student(
            name="Class 1 Test Student",
            enrollment_number="BCA_TEST_101",
            image_path="uploads/test_class.jpg",
            face_encoding_list=dummy_encoding,
            class_id=1,
            email="bca_student@school.edu"
        )

        # Log in as Teacher 1 (assigned to Class 1)
        self.client.post("/login", json={
            "email": "teacher@school.edu",
            "password": "password123"
        })

        # Fetch class students API
        resp = self.client.get("/api/teacher/students?class_id=1")
        self.assertEqual(resp.status_code, 200)
        data = json.loads(resp.data)
        self.assertTrue(data["success"])
        
        # Verify student is in teacher's list
        found = any(s["enrollment_number"] == "BCA_TEST_101" for s in data["students"])
        self.assertTrue(found)

        # Test teacher manual attendance
        resp_att = self.client.post("/api/teacher/attendance", json={
            "student_id": student_id,
            "class_id": 1,
            "status": "Present",
            "remarks": "Manual check"
        })
        self.assertEqual(resp_att.status_code, 200)
        data_att = json.loads(resp_att.data)
        self.assertTrue(data_att["success"])

        # Verify scan status is now DONE
        status_resp = self.client.get(f"/api/status/{student_id}")
        data_status = json.loads(status_resp.data)
        self.assertEqual(data_status["face_scan_status"], "DONE")

        # Cleanup
        database.delete_student(student_id)


if __name__ == "__main__":
    unittest.main()
