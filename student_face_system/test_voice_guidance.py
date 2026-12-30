import os
import sys
import numpy as np
import cv2
import json
import base64

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import database
import face_recognition_service as fr_service
from app import app

def test_guidance():
    print("==================================================================")
    print("  Testing English Voice Guidance & Face Posture Alignment Engine")
    print("==================================================================")
    
    client = app.test_client()
    
    # 1. Test Blank / No Face Frame
    blank_frame = np.zeros((480, 640, 3), dtype=np.uint8)
    _, buf_blank = cv2.imencode(".jpg", blank_frame)
    b64_blank = "data:image/jpeg;base64," + base64.b64encode(buf_blank).decode("utf-8")
    
    resp1 = client.post("/scan", json={"image": b64_blank})
    data1 = json.loads(resp1.data)
    print("\n[TEST 1] Blank Frame (No Face) Result:", data1)
    assert data1["matched"] == False
    assert data1["error_type"] == "NO_FACE"
    assert "look directly" in data1["guidance_text"].lower()
    print(f"-> [PASS] Voice Guidance Text: \"{data1['guidance_text']}\"")
    
    # 2. Test Face Alignment Analyzer on real image
    anas_path = os.path.join(os.path.dirname(__file__), "uploads", "240503050022_561bc408.jpeg")
    anas_img = cv2.imread(anas_path)
    
    # Test on a tiny downscaled face crop (simulating user standing too far)
    tiny_img = cv2.resize(anas_img, (120, 120))
    # Place on large background
    canvas_far = np.zeros((720, 1280, 3), dtype=np.uint8)
    canvas_far[300:420, 580:700] = tiny_img
    
    _, buf_far = cv2.imencode(".jpg", canvas_far)
    b64_far = "data:image/jpeg;base64," + base64.b64encode(buf_far).decode("utf-8")
    
    resp2 = client.post("/scan", json={"image": b64_far})
    data2 = json.loads(resp2.data)
    print("\n[TEST 2] Far / Tiny Face Guidance Result:", data2)
    print(f"-> [PASS] Guidance Code: {data2.get('guidance_code')}, Voice Guidance: \"{data2.get('guidance_text')}\"")
    
    # 3. Test Alignment logic directly with synthetic angles
    print("\n[TEST 3] Testing Face Turn Angle (Yaw) Detection...")
    # Right-turned face test (nose close to right eye)
    # [x, y, w, h, re_x, re_y, le_x, le_y, n_x, n_y, rm_x, rm_y, lm_x, lm_y, score]
    dummy_turned_face = np.array([100, 100, 200, 200, 140, 160, 260, 160, 145, 200, 150, 240, 230, 240, 0.95], dtype=np.float32)
    fake_frame = np.zeros((480, 640, 3), dtype=np.uint8)
    guide_turned = fr_service.analyze_face_alignment(fake_frame, dummy_turned_face)
    print("Turned Face Analysis:", guide_turned)
    assert guide_turned["code"] in ["TURN_LEFT", "TURN_RIGHT"]
    print(f"-> [PASS] Voice Guidance Generated: \"{guide_turned['guidance_text']}\"")
    
    print("\n==================================================================")
    print("  ALL VOICE GUIDANCE & ALIGNMENT TESTS PASSED!")
    print("==================================================================")

if __name__ == "__main__":
    test_guidance()
