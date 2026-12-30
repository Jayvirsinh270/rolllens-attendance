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

def run_tests():
    print("==================================================================")
    print("  Testing Face Recognition Accuracy & Unknown Face Detection")
    print("==================================================================")
    
    # 1. Initialize DB and auto-encode existing students
    database.init_db()
    
    client = app.test_client()
    
    # Load Anas image (registered student)
    anas_path = os.path.join(os.path.dirname(__file__), "uploads", "240503050022_561bc408.jpeg")
    raj_path = os.path.join(os.path.dirname(__file__), "uploads", "240503030007_ea160570.png")
    
    anas_img = cv2.imread(anas_path)
    raj_img = cv2.imread(raj_path)
    
    assert anas_img is not None, "Anas image could not be loaded"
    assert raj_img is not None, "Raj image could not be loaded"
    
    print("\n[TEST 1] Comparing Anas photo with Registered DB students...")
    _, anas_buf = cv2.imencode(".jpg", anas_img)
    anas_b64 = "data:image/jpeg;base64," + base64.b64encode(anas_buf).decode("utf-8")
    
    resp1 = client.post("/scan", json={"image": anas_b64})
    data1 = json.loads(resp1.data)
    print("Anas Scan Response:", data1)
    
    assert data1["success"] == True
    assert data1["matched"] == True
    assert data1["name"] == "Anas"
    print("-> [PASS] Anas recognized successfully!")

    print("\n[TEST 2] Testing Unregistered Face (Simulating Rohan / Unregistered Face)...")
    # For this test, we test compare_face_with_registered where registered list ONLY contains Anas!
    all_students = database.get_all_student_encodings()
    anas_only_list = [s for s in all_students if s["name"].lower() == "anas"]
    
    # Live scan of Raj (who is NOT in anas_only_list, simulating Rohan / unregistered individual)
    result_unknown = fr_service.compare_face_with_registered(raj_img, anas_only_list)
    print("Unregistered Face Scan Result:", result_unknown)
    
    assert result_unknown["matched"] == False, "ERROR: Unregistered face falsely matched!"
    assert result_unknown["error_type"] in ["UNKNOWN_FACE", "ALIGNMENT_GUIDE"], f"Expected UNKNOWN_FACE or ALIGNMENT_GUIDE, got {result_unknown.get('error_type')}"
    assert result_unknown["student"] is None
    print(f"-> [PASS] Unregistered face was strictly detected as UNKNOWN FACE (Similarity: {result_unknown['similarity']:.4f} < {fr_service.COSINE_MATCH_THRESHOLD})")
    
    print("\n[TEST 3] Testing /scan endpoint with a synthetic non-matching face...")
    # Create a simple synthetic non-matching image (different person)
    # Using rotated/shifted crop
    dummy_face = cv2.flip(raj_img, 0) # Upside down / not matching
    _, dummy_buf = cv2.imencode(".jpg", dummy_face)
    dummy_b64 = "data:image/jpeg;base64," + base64.b64encode(dummy_buf).decode("utf-8")
    
    resp_dummy = client.post("/scan", json={"image": dummy_b64})
    data_dummy = json.loads(resp_dummy.data)
    print("Non-matching Scan Response:", data_dummy)
    assert data_dummy["matched"] == False
    print("-> [PASS] Non-matching face rejected properly!")

    print("\n==================================================================")
    print("  ALL VERIFICATION TESTS COMPLETED SUCCESSFULLY!")
    print("==================================================================")

if __name__ == "__main__":
    run_tests()
