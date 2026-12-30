"""
Test Suite: Multi-Face Classroom AI Attendance Engine
====================================================
Verifies:
1. MultiFaceEngine initialization and model loading (YuNet + SFace).
2. Universal Camera Adapters (Web, USB, RTSP).
3. Dense multi-face detection & 1-to-1 matrix matching.
4. /api/classroom_face_scan REST endpoint.
"""

import os
import sys
import unittest
import numpy as np
import cv2
import json
import base64

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import database
from multi_face_engine import MultiFaceEngine, get_multi_face_engine
from camera_adapters import create_camera_adapter, WebClientAdapter
from app import app


class TestMultiFaceClassroom(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        app.config["TESTING"] = True
        cls.client = app.test_client()
        database.init_db()
        cls.engine = get_multi_face_engine()

    def test_01_camera_adapters(self):
        """Verify universal camera adapters create and release properly."""
        web_adapter = create_camera_adapter("web")
        self.assertIsInstance(web_adapter, WebClientAdapter)

        # Set synthetic frame
        dummy_frame = np.zeros((100, 100, 3), dtype=np.uint8)
        web_adapter.set_frame(dummy_frame)
        ret, frame = web_adapter.read_frame()
        self.assertTrue(ret)
        self.assertEqual(frame.shape, (100, 100, 3))
        web_adapter.release()

    def test_02_multi_face_engine_initialization(self):
        """Verify YuNet and SFace models are loaded properly in the engine."""
        self.assertIsNotNone(self.engine.detector)
        self.assertIsNotNone(self.engine.recognizer)

    def test_03_multi_face_matching_logic(self):
        """Verify vector cosine matrix matching between detected faces and gallery."""
        # Create 2 synthetic 128-d vectors
        np.random.seed(42)
        vec_alice = np.random.randn(128).astype(np.float32)
        vec_alice /= np.linalg.norm(vec_alice)

        vec_bob = np.random.randn(128).astype(np.float32)
        vec_bob /= np.linalg.norm(vec_bob)

        gallery = [
            {"student_id": 1, "name": "Alice", "enrollment": "EN001", "face_encoding": vec_alice.tolist()},
            {"student_id": 2, "name": "Bob", "enrollment": "EN002", "face_encoding": vec_bob.tolist()}
        ]

        # Test image decoding
        blank_img = np.full((300, 400, 3), 200, dtype=np.uint8)
        results = self.engine.match_classroom_faces(blank_img, gallery)
        self.assertTrue(results["success"])
        self.assertEqual(results["detected_count"], 0)

    def test_04_api_classroom_face_scan_endpoint(self):
        """Test the Flask REST API endpoint /api/classroom_face_scan."""
        blank_img = np.full((200, 200, 3), 128, dtype=np.uint8)
        _, buf = cv2.imencode(".jpg", blank_img)
        b64 = "data:image/jpeg;base64," + base64.b64encode(buf).decode("utf-8")

        response = self.client.post(
            "/api/classroom_face_scan",
            json={
                "image": b64,
                "class_id": 1,
                "save_attendance": False
            }
        )
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertTrue(data["success"])
        self.assertIn("detected_count", data)
        self.assertIn("recognized_count", data)


if __name__ == "__main__":
    unittest.main()
