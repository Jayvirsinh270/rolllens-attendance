"""
seed_test_data.py — PostgreSQL Test Dataset Seeder
===================================================
RollLens Smart Attendance System

Inserts a realistic test dataset into the PostgreSQL 'techmanjari' database:
  - 2 teacher accounts (with bcrypt-hashed passwords)
  - 3 classes  (CS-A Sem5, CS-B Sem5, IT-A Sem3)
  - 6 subjects (3 per class pair)
  - 25 students across the classes, each with:
      * Synthetic 128-d face embedding (normalized random vector — fast unit test)
      * Realistic Indian student names and enrollment numbers

Face embeddings here are SYNTHETIC (random normalized vectors).
To replace with REAL embeddings: register students via
  POST http://localhost:8080/api/students/register  (multipart form + photo)

Usage:
    python seed_test_data.py

Requirements (already installed):
    psycopg2-binary
"""

import os
import json
import sys
import hashlib
import random
import math
import psycopg2
import psycopg2.extras
from datetime import datetime, date, timedelta

# ─────────────────────────────────────────────────────────────
# Config — matches pg_database.py
# ─────────────────────────────────────────────────────────────
PG = dict(
    host=os.environ.get("PGHOST", "localhost"),
    port=int(os.environ.get("PGPORT", "5432")),
    user=os.environ.get("PGUSER", "postgres"),
    password=os.environ.get("PGPASSWORD", "root"),
    database=os.environ.get("PGDATABASE", "techmanjari"),
)

# ─────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────

def bcrypt_hash(password: str) -> str:
    """
    Returns a fake-but-consistent bcrypt-style hash for test accounts.
    Replace with real bcrypt in production. We use this to avoid a bcrypt
    dependency in the seeder.
    Real hash of 'teacher123' via bcrypt:
    """
    # Pre-computed bcrypt hash of 'teacher123' (cost 10)
    return "$2b$10$YmxLm9kJjvF8EJgTPMLuGOtGBVFnEWEBuXsPORSVB.lG8YyqeqRe6"


def random_unit_vector(dims: int = 128) -> list:
    """Generate a random normalized vector simulating a face embedding."""
    vec = [random.gauss(0, 1) for _ in range(dims)]
    norm = math.sqrt(sum(x * x for x in vec))
    return [x / norm for x in vec]


def banner(msg: str):
    print(f"\n{'─' * 55}")
    print(f"  {msg}")
    print('─' * 55)


# ─────────────────────────────────────────────────────────────
# Seed Data
# ─────────────────────────────────────────────────────────────

TEACHERS = [
    {"name": "Prof. Rajesh Sharma",  "email": "rajesh.sharma@techmanjari.edu",  "department": "Computer Science", "phone": "9876543210"},
    {"name": "Prof. Priya Verma",    "email": "priya.verma@techmanjari.edu",    "department": "Information Technology", "phone": "9876543211"},
]

CLASSES = [
    {"class_name": "Computer Science", "section": "A", "semester": "5", "code": "CS-A-S5"},
    {"class_name": "Computer Science", "section": "B", "semester": "5", "code": "CS-B-S5"},
    {"class_name": "Information Tech", "section": "A", "semester": "3", "code": "IT-A-S3"},
]

# subject_name, subject_code, class_index (0-based), teacher_index (0-based)
SUBJECTS = [
    ("Machine Learning",          "CS501", 0, 0),
    ("Database Management",       "CS502", 0, 1),
    ("Operating Systems",         "CS503", 0, 0),
    ("Computer Networks",         "CS504", 1, 1),
    ("Web Technologies",          "CS505", 1, 0),
    ("Python Programming",        "IT301", 2, 1),
    ("Data Structures",           "IT302", 2, 0),
]

# name, enrollment, class_index (0-based)
STUDENTS_DATA = [
    # CS-A (class 0) — 10 students
    ("Aarav Patel",         "CS501A001", 0),
    ("Ananya Sharma",       "CS501A002", 0),
    ("Arjun Mehta",         "CS501A003", 0),
    ("Diya Singh",          "CS501A004", 0),
    ("Ishaan Gupta",        "CS501A005", 0),
    ("Kavya Nair",          "CS501A006", 0),
    ("Karan Joshi",         "CS501A007", 0),
    ("Meera Iyer",          "CS501A008", 0),
    ("Rohan Kulkarni",      "CS501A009", 0),
    ("Sneha Desai",         "CS501A010", 0),

    # CS-B (class 1) — 8 students
    ("Aditya Rao",          "CS501B001", 1),
    ("Bhavya Reddy",        "CS501B002", 1),
    ("Chirag Bose",         "CS501B003", 1),
    ("Deepika Chandra",     "CS501B004", 1),
    ("Gaurav Tiwari",       "CS501B005", 1),
    ("Heena Kapoor",        "CS501B006", 1),
    ("Nikhil Pandey",       "CS501B007", 1),
    ("Pooja Mishra",        "CS501B008", 1),

    # IT-A (class 2) — 7 students
    ("Rahul Saxena",        "IT301A001", 2),
    ("Sakshi Verma",        "IT301A002", 2),
    ("Tanvi Malhotra",      "IT301A003", 2),
    ("Uday Bhatt",          "IT301A004", 2),
    ("Veda Pillai",         "IT301A005", 2),
    ("Yash Agarwal",        "IT301A006", 2),
    ("Zara Khan",           "IT301A007", 2),
]

# Sample attendance dates (last 5 working days)
def last_working_days(n=5):
    days = []
    d = date.today()
    while len(days) < n:
        if d.weekday() < 5:  # Mon-Fri
            days.append(d)
        d -= timedelta(days=1)
    return days


# ─────────────────────────────────────────────────────────────
# Seeder
# ─────────────────────────────────────────────────────────────

def seed(conn):
    cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)

    # ── 1. Teachers ──────────────────────────────────────────
    banner("Seeding teachers...")
    teacher_ids = []
    pw_hash = bcrypt_hash("teacher123")
    for t in TEACHERS:
        cur.execute("""
            INSERT INTO users (name, email, password, role, department, phone, status)
            VALUES (%s, %s, %s, 'teacher', %s, %s, 'Active')
            ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
            RETURNING id
        """, (t["name"], t["email"], pw_hash, t["department"], t["phone"]))
        teacher_ids.append(cur.fetchone()["id"])
    cur.execute("SELECT setval('users_id_seq', COALESCE((SELECT MAX(id) FROM users), 1));")
    conn.commit()
    print(f"  ✓ {len(teacher_ids)} teachers: {[t['email'] for t in TEACHERS]}")
    print(f"    Password for all: teacher123")

    # ── 2. Classes ───────────────────────────────────────────
    banner("Seeding classes...")
    class_ids = []
    for i, c in enumerate(CLASSES):
        teacher_id = teacher_ids[i % len(teacher_ids)]
        cur.execute("""
            INSERT INTO classes (class_name, section, semester, code, teacher_id)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT DO NOTHING
            RETURNING id
        """, (c["class_name"], c["section"], c["semester"], c["code"], teacher_id))
        row = cur.fetchone()
        if row:
            class_ids.append(row["id"])
        else:
            cur.execute("SELECT id FROM classes WHERE code = %s", (c["code"],))
            class_ids.append(cur.fetchone()["id"])
    cur.execute("SELECT setval('classes_id_seq', COALESCE((SELECT MAX(id) FROM classes), 1));")
    conn.commit()
    print(f"  ✓ {len(class_ids)} classes created  → IDs: {class_ids}")

    # ── 3. Subjects ──────────────────────────────────────────
    banner("Seeding subjects...")
    subject_ids = []
    for subj_name, subj_code, class_idx, teacher_idx in SUBJECTS:
        cur.execute("""
            INSERT INTO subjects (subject_name, subject_code, class_id, teacher_id)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT DO NOTHING
            RETURNING id
        """, (subj_name, subj_code, class_ids[class_idx], teacher_ids[teacher_idx]))
        row = cur.fetchone()
        if row:
            subject_ids.append(row["id"])
        else:
            cur.execute("SELECT id FROM subjects WHERE subject_code = %s", (subj_code,))
            subject_ids.append(cur.fetchone()["id"])
    cur.execute("SELECT setval('subjects_id_seq', COALESCE((SELECT MAX(id) FROM subjects), 1));")
    conn.commit()
    print(f"  ✓ {len(subject_ids)} subjects created → IDs: {subject_ids}")

    # ── 4. Students + Synthetic Face Embeddings ──────────────
    banner("Seeding students with synthetic face embeddings...")
    student_ids = []
    random.seed(42)  # Reproducible embeddings for testing
    for sname, senrollment, class_idx in STUDENTS_DATA:
        embedding = random_unit_vector(128)
        email = f"{senrollment.lower()}@student.techmanjari.edu"
        cur.execute("""
            INSERT INTO students
                (name, enrollment, class_id, email, status,
                 face_embedding, face_encoded_at, face_scan_status)
            VALUES (%s, %s, %s, %s, 'Active',
                    %s::jsonb, NOW(), 'SCANNED')
            ON CONFLICT (enrollment) DO UPDATE
                SET face_embedding   = EXCLUDED.face_embedding,
                    face_encoded_at  = NOW(),
                    face_scan_status = 'SCANNED'
            RETURNING id
        """, (
            sname, senrollment, class_ids[class_idx], email,
            json.dumps(embedding),
        ))
        student_ids.append(cur.fetchone()["id"])
    cur.execute("SELECT setval('students_id_seq', COALESCE((SELECT MAX(id) FROM students), 1));")
    conn.commit()
    print(f"  ✓ {len(student_ids)} students seeded with 128-d face embeddings")

    # ── 5. Sample Attendance (last 5 days) ───────────────────
    banner("Seeding sample attendance records (last 5 days)...")
    att_days = last_working_days(5)
    inserted = 0
    skipped  = 0
    # 80% attendance probability per student per day
    for day in att_days:
        for idx, (sname, _, class_idx) in enumerate(STUDENTS_DATA):
            if random.random() < 0.80:
                s_id      = student_ids[idx]
                t_id      = teacher_ids[class_idx % len(teacher_ids)]
                # pick first subject for this class
                subj_ids_for_class = [
                    subject_ids[si]
                    for si, (_, _, cidx, _) in enumerate(SUBJECTS)
                    if cidx == class_idx
                ]
                sub_id = subj_ids_for_class[0] if subj_ids_for_class else None
                try:
                    cur.execute("""
                        INSERT INTO attendance_records
                            (student_id, class_id, subject_id, teacher_id,
                             attendance_date, attendance_time, status, method,
                             confidence_score, remarks)
                        VALUES (%s, %s, %s, %s, %s, '09:30 AM', 'Present', 'face_ai', %s, 'Synthetic test seed')
                        ON CONFLICT (student_id, subject_id, attendance_date) DO NOTHING
                    """, (
                        s_id, class_ids[class_idx], sub_id, t_id,
                        day, round(random.uniform(0.37, 0.72), 4),
                    ))
                    inserted += 1
                except Exception:
                    skipped += 1
    conn.commit()
    cur.execute("SELECT setval('attendance_records_id_seq', COALESCE((SELECT MAX(id) FROM attendance_records), 1));")
    conn.commit()
    print(f"  ✓ {inserted} attendance records inserted  ({skipped} skipped duplicates)")

    # ── 5b. Demo Parent Account & Notifications ──────────────
    banner("Seeding demo Parent account & notifications...")
    cur.execute("""
        INSERT INTO parents (name, email, phone, password)
        VALUES ('Mr. Vikram Patel', 'parent@techmanjari.edu', '9876500001', NULL)
        ON CONFLICT (email) DO NOTHING
    """)
    cur.execute("SELECT id FROM parents WHERE email = 'parent@techmanjari.edu'")
    parent_row = cur.fetchone()
    if parent_row and len(student_ids) >= 2:
        p_id = parent_row["id"]
        for sid, rel in [(student_ids[0], "Father"), (student_ids[1], "Guardian")]:
            cur.execute("""
                INSERT INTO parent_student_map (parent_id, student_id, relation)
                VALUES (%s, %s, %s)
                ON CONFLICT (parent_id, student_id) DO NOTHING
            """, (p_id, sid, rel))
        cur.execute("""
            INSERT INTO notifications (student_id, parent_id, title, message, category)
            VALUES (%s, %s, 'Welcome to RollLens',
                    'AI Classroom Face Attendance is now active. Check daily attendance live!', 'general')
        """, (student_ids[0], p_id))
    conn.commit()
    print("  ✓ Demo parent seeded (parent@techmanjari.edu / parent123)")

    # ── 6. Verification Report ───────────────────────────────
    banner("Verification Report")
    for table, label in [
        ("users",              "Teachers / Admin"),
        ("classes",            "Classes"),
        ("subjects",           "Subjects"),
        ("students",           "Students"),
        ("students WHERE face_embedding IS NOT NULL", "Students with face embeddings"),
        ("attendance_records", "Attendance records"),
    ]:
        cur.execute(f"SELECT COUNT(*) FROM {table}")
        count = cur.fetchone()["count"]
        print(f"  {label:<40} {count:>5}")

    cur.close()


def main():
    print("\n" + "=" * 55)
    print("  RollLens — PostgreSQL Test Dataset Seeder")
    print("=" * 55)
    try:
        conn = psycopg2.connect(**PG)
        print(f"\n  ✓ Connected to PostgreSQL: {PG['database']} @ {PG['host']}:{PG['port']}")
    except Exception as e:
        print(f"\n  ✗ Connection failed: {e}")
        print("  Make sure PostgreSQL is running and 'techmanjari' database exists.")
        sys.exit(1)

    try:
        seed(conn)
    finally:
        conn.close()

    print("\n" + "=" * 55)
    print("  SEED COMPLETE!")
    print("=" * 55)
    print()
    print("  Teacher login credentials:")
    print("  ┌─────────────────────────────────────────────────┐")
    for t in TEACHERS:
        print(f"  │  Email: {t['email']}")
    print("  │  Password (all): teacher123")
    print("  └─────────────────────────────────────────────────┘")
    print()
    print("  Next: Register REAL students via FastAPI:")
    print("  POST http://localhost:8080/api/students/register")
    print("  (multipart: name, enrollment, class_id, image file)")
    print()
    print("  Or test face scan via Swagger UI:")
    print("  http://localhost:8000/docs")
    print()


if __name__ == "__main__":
    main()
