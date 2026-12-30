import os
import sys
import json
import io
import csv

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import database
from app import app

def test_reports():
    print("==================================================================")
    print("  Testing Attendance Reports (Face Biometrics, QR, Manual & Export)")
    print("==================================================================")
    
    database.init_db()
    client = app.test_client()
    with client.session_transaction() as sess:
        sess["teacher_id"] = 1
        sess["teacher_name"] = "Dr. Robert Vance"
    
    # 1. Test /reports page HTML load
    print("\n[TEST 1] Loading /reports page...")
    resp_page = client.get("/reports")
    assert resp_page.status_code == 200
    assert b"Attendance Report Breakdown" in resp_page.data
    assert b"Face Biometrics Log" in resp_page.data
    print("-> [PASS] /reports HTML page rendered successfully (200 OK)")

    # 2. Test /api/reports default (Face Biometrics Log)
    print("\n[TEST 2] Fetching /api/reports (default Face Biometrics)...")
    resp_face = client.get("/api/reports")
    assert resp_face.status_code == 200
    data_face = json.loads(resp_face.data)
    print("Face Biometrics records count:", data_face["count"])
    assert data_face["success"] == True
    print("-> [PASS] /api/reports default (face_only) verified successfully")

    # 3. Test /api/reports for non_face
    print("\n[TEST 3] Fetching /api/reports?method=non_face...")
    resp_non_face = client.get("/api/reports?method=non_face")
    assert resp_non_face.status_code == 200
    data_non_face = json.loads(resp_non_face.data)
    print("Non-Face records count:", data_non_face["count"])
    assert data_non_face["success"] == True
    print("-> [PASS] /api/reports?method=non_face verified successfully")

    # 4. Test /api/reports for unscanned_today
    print("\n[TEST 4] Fetching /api/reports?method=unscanned_today...")
    resp_unscanned = client.get("/api/reports?method=unscanned_today")
    assert resp_unscanned.status_code == 200
    data_unscanned = json.loads(resp_unscanned.data)
    print("Unscanned today count:", data_unscanned["count"])
    assert data_unscanned["success"] == True
    print("-> [PASS] /api/reports?method=unscanned_today verified successfully")

    # 5. Test /api/reports for all combined records
    print("\n[TEST 5] Fetching /api/reports?method=all...")
    resp_all = client.get("/api/reports?method=all")
    assert resp_all.status_code == 200
    data_all = json.loads(resp_all.data)
    print("All records count:", data_all["count"])
    assert data_all["success"] == True
    print("-> [PASS] /api/reports?method=all verified successfully")

    # 6. Test CSV Export endpoint (default face_only)
    print("\n[TEST 6] Testing CSV Export endpoint /api/reports/export (default)...")
    resp_export = client.get("/api/reports/export")
    assert resp_export.status_code == 200
    assert resp_export.mimetype == "text/csv"
    assert "attachment;filename=" in resp_export.headers.get("Content-Disposition", "")
    
    csv_text = resp_export.data.decode("utf-8")
    lines = csv_text.strip().split("\n")
    print(f"Exported CSV header line: {lines[0]}")
    assert "Student Name" in lines[0]
    assert "Attendance Method" in lines[0]
    print(f"Total exported rows: {len(lines)}")
    print("-> [PASS] CSV Export verified successfully!")

    print("\n==================================================================")
    print("  ALL ATTENDANCE REPORT & EXPORT TESTS PASSED FLAWLESSLY!")
    print("==================================================================")

if __name__ == "__main__":
    test_reports()
