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

def test_full_flow():
    client = app.test_client()
    
    # Pre-test cleanup
    existing = database.get_student_by_enrollment("EN2026888")
    if existing:
        database.delete_student(existing["id"])

    # Check if single_student.jpg exists, otherwise create it from t3.jfif
    img_path = os.path.join(os.path.dirname(__file__), "single_student.jpg")
    if not os.path.exists(img_path):
        source_jfif = os.path.join(os.path.dirname(os.path.dirname(__file__)), "t3.jfif")
        if os.path.exists(source_jfif):
            source_img = cv2.imread(source_jfif)
            crop = source_img[5:110, 65:170]
            cv2.imwrite(img_path, crop)
        else:
            raise FileNotFoundError("Could not find test image")

    sample_img = cv2.imread(img_path)
    assert sample_img is not None, "Failed to load sample test image"

    print("\n[1] Registering student via /register endpoint...")
    with open(img_path, "rb") as f:
        reg_resp = client.post("/register", data={
            "name": "Rohan Nawani",
            "enrollment_number": "EN2026888",
            "image": (f, "single_student.jpg")
        }, content_type="multipart/form-data")

    reg_data = json.loads(reg_resp.data)
    print("Registration response:", reg_data)
    assert reg_data["success"] == True, f"Registration failed: {reg_data}"
    student_id = reg_data["student_id"]
    print(f"-> Student successfully registered with ID #{student_id}")

    # 2. Check initial status is NOT SCANNED
    status_resp = client.get(f"/api/status/{student_id}")
    status_data = json.loads(status_resp.data)
    print("\n[2] Initial student status:", status_data)
    assert status_data["face_scan_status"] == "NOT SCANNED"

    # 3. Simulate Webcam Scan with the matching face frame
    _, buffer = cv2.imencode(".jpg", sample_img)
    base64_frame = "data:image/jpeg;base64," + base64.b64encode(buffer).decode("utf-8")

    print("\n[3] Simulating live webcam frame scan via /scan endpoint...")
    scan_resp = client.post("/scan", json={"image": base64_frame})
    scan_data = json.loads(scan_resp.data)
    print("First scan response:", scan_data)
    assert scan_data["success"] == True
    assert scan_data["matched"] == True
    assert scan_data["already_scanned"] == False
    assert scan_data["status"] == "DONE"
    assert scan_data["name"] == "Rohan Nawani"
    print(f"-> [SUCCESS] Face Recognized: {scan_data['name']} (Confidence: {scan_data['confidence']}%)")

    # 4. Check status updated to DONE in database
    status_resp2 = client.get(f"/api/status/{student_id}")
    status_data2 = json.loads(status_resp2.data)
    print("\n[4] Status after first scan:", status_data2)
    assert status_data2["face_scan_status"] == "DONE"
    assert status_data2["scanned_today"] == True
    print("-> Student status successfully updated to 'DONE' in database!")

    # 5. Simulate duplicate scan on the same day
    print("\n[5] Simulating second scan on the same day (duplicate entry prevention test)...")
    scan_resp2 = client.post("/scan", json={"image": base64_frame})
    scan_data2 = json.loads(scan_resp2.data)
    print("Duplicate scan response:", scan_data2)
    assert scan_data2["success"] == True
    assert scan_data2["matched"] == True
    assert scan_data2["already_scanned"] == True
    assert scan_data2["status"] == "Already Scanned"
    print("-> Duplicate prevention verified: System detected student already scanned today!")

    # 6. Verify scan history endpoint
    print("\n[6] Checking student scan history endpoint...")
    detail_resp = client.get(f"/api/student/{student_id}")
    detail_data = json.loads(detail_resp.data)
    print("Student history entries count:", len(detail_data["history"]))
    assert len(detail_data["history"]) == 1
    print("-> History entry contains:", detail_data["history"][0])

    # 7. Test search and filtering
    print("\n[7] Testing search by enrollment number...")
    search_resp = client.get("/api/students?search=EN2026888")
    search_data = json.loads(search_resp.data)
    assert len(search_data["students"]) == 1
    assert search_data["students"][0]["enrollment_number"] == "EN2026888"
    print("-> Dynamic search verified!")

    # Cleanup test files & DB entry
    database.delete_student(student_id)
    if os.path.exists(img_path):
        os.remove(img_path)

    print("\n==========================================================================")
    print("ALL END-TO-END VERIFICATION TESTS PASSED FLAWLESSLY!")
    print("==========================================================================")

if __name__ == "__main__":
    test_full_flow()
