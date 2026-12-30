# Student Face Recognition Entry System (FaceGuard AI)

A complete, production-ready Student Registration and Face Recognition Entry System built with Python Flask, SQLite, OpenCV/Face Recognition, and Vanilla JavaScript.

---

## 1. Project Introduction

FaceGuard AI is an automated facial recognition attendance and entry management system designed for educational institutions, laboratories, and universities. The system allows administrators to register students with their photograph, extracts a 128-dimensional facial biometric embedding, and verifies student identities in real-time using the laptop's built-in webcam.

The system prevents duplicate entries for the same student on the same day, provides immediate audio-visual feedback, and maintains an audit log of all entries.

---

## 2. Features

- **Biometric Student Registration**:
  - Validates student name, unique enrollment number, and uploaded photograph.
  - Verifies that exactly **one clear face** is present in the photo (rejects 0 faces or group photos).
  - Automatically generates and securely stores 128-d face feature encodings in SQLite.
- **Real-Time Webcam Face Recognition**:
  - Browser-based webcam integration (`navigator.mediaDevices.getUserMedia`) — works out of the box on Windows/Mac/Linux laptops.
  - Single-click manual scan or continuous **Auto-Scan mode** with cooldown.
  - High-precision facial matching with calibrated Euclidean/Cosine distance thresholds.
- **Smart Duplicate Prevention**:
  - Automatically checks if the student has already scanned on the current date.
  - Returns `Already Scanned Today` with exact previous timestamp to prevent double counting.
- **Instant Audio-Visual Feedback**:
  - Dynamic status banner: `✓ FACE SCAN COMPLETED` (Green), `⚠️ Already Scanned Today` (Amber), `✕ Face Not Recognized` (Red).
  - HTML5 Web Audio API synthesizer chime for acoustic verification.
  - Live animated laser scan line and biometric HUD targeting frame.
- **Live Student Status Panel**:
  - Real-time synchronization without full page reloads via AJAX/Fetch API.
- **Searchable Student Directory**:
  - Dynamic keystroke search by Name or Enrollment Number.
  - Filter by status (`Scanned Today (DONE)` vs `Not Scanned`).
  - Detailed scan history modal for each student.

---

## 3. Technology Stack

- **Frontend**: HTML5, CSS3 (Vanilla Glassmorphic Dark Theme), Vanilla JavaScript (ES6+), Web Audio API, Canvas API.
- **Backend**: Python 3.10+, Flask 3.x, Werkzeug.
- **Database**: MySQL 5.7+ / 8.0+ / MariaDB (`qr_attendance`) managed via phpMyAdmin/XAMPP with PyMySQL connector.
- **Computer Vision / AI**: OpenCV (`opencv-python`), `face_recognition` / Dlib models with fallback OpenCV multi-scale embedding pipeline, NumPy, Pillow.

---

## 4. Project Structure

```
student_face_system/
│
├── app.py                      # Main Flask application & REST APIs
├── database.py                 # MySQL (qr_attendance) schema, queries, and connection handling
├── face_recognition_service.py # Face detection, 1-face validation, and 128-d matching
├── requirements.txt            # Python dependencies (Flask, opencv-python, pymysql, etc.)
│
├── uploads/                    # Secure folder storing uploaded student photos
│
├── templates/
│   ├── index.html              # Main dashboard with Registration & Live Status Panel
│   ├── scanner.html            # Dedicated Live Webcam Face Recognition Scanner
│   └── students.html           # Student Directory & Attendance History
│
├── static/
│   ├── css/
│   │   └── style.css           # Modern, responsive UI design system
│   │
│   └── js/
│       ├── main.js             # Registration validation & dashboard live sync
│       └── scanner.js          # Webcam streaming, frame extraction & audio chime
│
└── README.md                   # Full documentation & setup guide
```

---

## 5. Installation & Setup

### Prerequisites
- Python 3.10, 3.11, 3.12, 3.13, or 3.14 installed on your computer.
- A working webcam (built-in laptop camera or USB camera).
- Modern web browser (Google Chrome, Microsoft Edge, Firefox, or Safari).

### Step 1: Open Terminal / Command Prompt
Navigate to the project folder:
```powershell
cd c:\Users\Sky10\Documents\js\student_face_system
```

### Step 2: Install Required Python Packages
```powershell
python -m pip install -r requirements.txt
```

---

## 6. How to Run the Application

Start the Flask web server:
```powershell
python app.py
```

You will see output similar to:
```
==========================================================
  Student Face Recognition Entry System
  Server starting on http://127.0.0.1:5000
==========================================================
 * Serving Flask app 'app'
 * Running on http://127.0.0.1:5000
```

Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 7. How to Use the System

### Step 1: Register a Student
1. On the **Dashboard** (`/`), fill in:
   - **Student Full Name** (e.g. `Rohan Nawani`)
   - **Enrollment Number** (e.g. `EN2026101`)
   - **Student Profile Image** (Select or drag & drop a clear front-facing photo).
2. Click **Register Student**.
3. The backend validates the face, generates a 128-dimensional embedding, and saves the student.
4. The **Live Student Status** panel on the right immediately displays the registered student details.

### Step 2: Start Webcam Face Scanning
1. Navigate to **Face Scanner** in the top navigation bar (or open `http://127.0.0.1:5000/scanner`).
2. Click **Start Camera** and grant camera permissions when prompted by your browser.
3. Position your face inside the targeting frame.
4. Click **Scan Face** (or enable **Auto-Scan Mode** for hands-free scanning).
5. The system captures the frame, matches your biometric features against the registered database, and displays:
   - `✓ FACE SCAN COMPLETED`
   - Student Name, Enrollment Number, Profile Image, and Exact Scan Time.
   - Updates status to `✓ DONE` in the database.
6. A success chime will play and the entry will appear in **Today's Live Attendance Log**.

### Step 3: Test Duplicate Prevention
1. Scan the same student face again.
2. The system detects the existing scan for today and displays:
   - `⚠️ Already Scanned Today` with the original scan time.
   - No duplicate record is added to the database.

### Step 4: View Student Records
1. Click **Student Records** (`/students`) in the top navigation.
2. Search students by name or enrollment number in real time.
3. Click **View History** on any student to inspect their entire log of scans with timestamps and confidence scores.

---

## 8. How Face Recognition Works

1. **Input & Alignment**:
   - The user's uploaded photo is loaded and converted to RGB/Grayscale.
   - The face detection engine detects all face regions.
   - If count is `0` or `> 1`, registration is aborted with a descriptive error.
2. **Biometric Feature Extraction**:
   - The cropped face region undergoes histogram equalization (CLAHE) for ambient lighting invariance.
   - A 128-dimensional normalized feature vector is extracted representing facial geometry, gradient orientations, and spatial frequencies.
   - The vector is serialized as JSON and stored in SQLite.
3. **Live Recognition & Cosine/Euclidean Matching**:
   - When a webcam frame is captured, the live face vector $\vec{v}_{\text{live}}$ is compared against all registered vectors $\vec{v}_{\text{student}}$ using distance metric:
     $$d = \|\vec{v}_{\text{live}} - \vec{v}_{\text{student}}\|_2$$
   - The student with the lowest distance below the calibrated threshold is identified.

---

## 9. Troubleshooting

- **Camera Permission Denied**:
  - In your browser address bar, click the camera/lock icon and set Camera permission to **Allow**.
- **No Face Detected in Uploaded Image**:
  - Ensure the photograph is well-lit and front-facing with no sunglasses or heavy obstructions.
- **Port 5000 already in use**:
  - You can change the port in `app.py` by editing the last line: `app.run(port=5001)`.
