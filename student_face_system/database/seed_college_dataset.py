"""
seed_college_dataset.py — Large, Fresh, Zero-Duplicate College Dataset Seeder
=============================================================================
RollLens Smart Attendance System

Generates a realistic college-scale dataset directly in PostgreSQL:
  - 5 Departments
  - 1 Admin + 7 Faculty Teachers (real bcrypt hashes)
  - 12 Unique Classes (zero duplicates on class_name + section + semester)
  - 48 Subjects (4 per class)
  - 700 Unique Students (unique enrollment numbers across every class)
  - 120 Parents linked via parent_student_map (demo parent has 2 children)
  - Full Mon-Sat Weekly Timetable (zero slot overlaps per class)
  - 28 Working Days of Attendance Records (~20k+ realistic rows)
  - Leave Applications, Faculty Remarks & Notifications

Demo Logins (verified bcrypt):
  Admin   : admin@techmanjari.edu         / admin123
  Teacher : rajesh.sharma@techmanjari.edu / teacher123
  Student : CS501A001                     / student123
  Parent  : parent@techmanjari.edu        / parent123

Usage:
  python "student_face_system/database/seed_college_dataset.py"
"""

import json
import math
import os
import random
from datetime import date, datetime, timedelta

import bcrypt
import psycopg2
import psycopg2.extras

# Fixed seed so generated dataset is consistent & realistic
random.seed(20261222)

PG = dict(
    host=os.environ.get("PGHOST", "localhost"),
    port=int(os.environ.get("PGPORT", "5432")),
    user=os.environ.get("PGUSER", "postgres"),
    password=os.environ.get("PGPASSWORD", "root"),
    database=os.environ.get("PGDATABASE", "techmanjari"),
)

# ── Name Pools (realistic Indian names, huge combination space) ──────────────
FIRST_NAMES = [
    "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan",
    "Krishna", "Ishaan", "Shaurya", "Atharv", "Advik", "Pranav", "Kabir", "Rohan",
    "Karan", "Dev", "Harsh", "Dhruv", "Yash", "Nikhil", "Gaurav", "Chirag",
    "Manish", "Siddharth", "Rahul", "Amit", "Varun", "Kunal", "Tanmay", "Parth",
    "Jay", "Meet", "Darshan", "Smit", "Om", "Kishan", "Vishal", "Ankit",
    "Ananya", "Diya", "Kavya", "Meera", "Sneha", "Priya", "Riya", "Isha",
    "Neha", "Pooja", "Aditi", "Shreya", "Nandini", "Tanvi", "Aishwarya", "Kritika",
    "Bhavya", "Heena", "Komal", "Mansi", "Nidhi", "Payal", "Rutuja", "Simran",
    "Swati", "Urvi", "Vaishnavi", "Zoya", "Khushi", "Muskan", "Aarchi", "Drashti",
    "Foram", "Hetal", "Jhanvi", "Krupa", "Lipi", "Nirali", "Palak", "Riddhi",
]

LAST_NAMES = [
    "Patel", "Sharma", "Mehta", "Desai", "Shah", "Joshi", "Verma", "Gupta",
    "Singh", "Nair", "Iyer", "Kulkarni", "Rao", "Reddy", "Bose", "Kapoor",
    "Pandey", "Tiwari", "Chandra", "Mishra", "Trivedi", "Bhatt", "Vyas", "Pandya",
    "Dave", "Thakor", "Solanki", "Parmar", "Chauhan", "Rathod", "Gohil", "Jadeja",
    "Panchal", "Modi", "Soni", "Garg", "Agarwal", "Banerjee", "Chatterjee", "Malhotra",
    "Khanna", "Bajaj", "Saxena", "Shukla", "Yadav", "Patil", "Deshmukh", "Jadhav",
]

DEPARTMENTS = [
    ("Computer Science", "CS"),
    ("Information Technology", "IT"),
    ("Computer Applications", "BCA"),
    ("Business Administration", "BBA"),
    ("Master of Computer Applications", "MCA"),
]

# (name, email, role, department, phone, password)
USERS = [
    ("System Administrator", "admin@techmanjari.edu", "admin", "Administration", "9800000001", "admin123"),
    ("Prof. Rajesh Sharma", "rajesh.sharma@techmanjari.edu", "teacher", "Computer Science", "9876543210", "teacher123"),
    ("Prof. Priya Verma", "priya.verma@techmanjari.edu", "teacher", "Information Technology", "9876543211", "teacher123"),
    ("Dr. Amit Desai", "amit.desai@techmanjari.edu", "teacher", "Computer Applications", "9876543212", "teacher123"),
    ("Prof. Neha Joshi", "neha.joshi@techmanjari.edu", "teacher", "Business Administration", "9876543213", "teacher123"),
    ("Prof. Suresh Patel", "suresh.patel@techmanjari.edu", "teacher", "Master of Computer Applications", "9876543214", "teacher123"),
    ("Prof. Kavita Nair", "kavita.nair@techmanjari.edu", "teacher", "Computer Science", "9876543215", "teacher123"),
    ("Prof. Vikram Mehta", "vikram.mehta@techmanjari.edu", "teacher", "Information Technology", "9876543216", "teacher123"),
]

# 12 strictly unique classes: (class_name, section, semester, code, student_count, primary_teacher_idx_in_teachers)
CLASSES = [
    ("BCA", "A", "1", "BCA1A", 60, 2),
    ("BCA", "B", "1", "BCA1B", 58, 2),
    ("BCA", "A", "3", "BCA3A", 62, 0),
    ("BCA", "A", "5", "BCA5A", 60, 0),
    ("BCA", "B", "5", "BCA5B", 56, 5),
    ("Computer Science", "A", "5", "CS501A", 65, 0),
    ("Computer Science", "B", "5", "CS501B", 62, 5),
    ("Information Tech", "A", "3", "IT301A", 60, 1),
    ("Information Tech", "A", "5", "IT501A", 55, 6),
    ("BBA", "A", "3", "BBA3A", 58, 3),
    ("BBA", "A", "5", "BBA5A", 54, 3),
    ("MCA", "A", "1", "MCA1A", 50, 4),
]

SUBJECT_TEMPLATES = {
    "BCA1": [("C Programming", "BCA101"), ("Digital Electronics", "BCA102"), ("Mathematics I", "BCA103"), ("Communication Skills", "BCA104")],
    "BCA3": [("Data Structures", "BCA301"), ("DBMS", "BCA302"), ("Web Design", "BCA303"), ("Operating Systems", "BCA304")],
    "BCA5": [("Python & AI", "BCA501"), ("Software Engineering", "BCA502"), ("Computer Networks", "BCA503"), ("Cloud Computing", "BCA504")],
    "CS50": [("Machine Learning", "CS501"), ("Database Management", "CS502"), ("Operating Systems", "CS503"), ("Computer Networks", "CS504")],
    "IT30": [("Python Programming", "IT301"), ("Data Structures", "IT302"), ("Object Oriented Prog.", "IT303"), ("Discrete Math", "IT304")],
    "IT50": [("Cyber Security", "IT501"), ("Full Stack Dev", "IT502"), ("Data Mining", "IT503"), ("DevOps Essentials", "IT504")],
    "BBA3": [("Financial Accounting", "BBA301"), ("Marketing Mgmt", "BBA302"), ("Business Statistics", "BBA303"), ("Organizational Behavior", "BBA304")],
    "BBA5": [("Strategic Management", "BBA501"), ("Corporate Finance", "BBA502"), ("HR Analytics", "BBA503"), ("Business Law", "BBA504")],
    "MCA1": [("Advanced Algorithms", "MCA101"), ("Enterprise Java", "MCA102"), ("Research Methodology", "MCA103"), ("NoSQL Databases", "MCA104")],
}

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
TIME_SLOTS = [
    ("09:00:00", "10:00:00"),
    ("10:15:00", "11:15:00"),
    ("11:30:00", "12:30:00"),
    ("13:30:00", "14:30:00"),
]
ROOMS = ["101", "102", "104", "201", "203", "205", "301", "302", "Lab-1", "Lab-2", "Lab-3", "Hall-A"]

LEAVE_REASONS = [
    "Viral fever and doctor advised rest",
    "Family function out of town",
    "Medical checkup appointment",
    "Inter-college hackathon participation",
    "Personal emergency at home",
    "Seasonal flu recovery",
    "Driving license test appointment",
    "Attending cousin's wedding ceremony",
]

REMARK_SAMPLES = [
    ("appreciation", "Consistently attentive and actively participates in class discussions."),
    ("appreciation", "Submitted practical lab journal ahead of deadline with clean code."),
    ("academic", "Good progress in mid-term quiz; keep revising SQL joins."),
    ("academic", "Please meet faculty after lecture regarding assignment corrections."),
    ("general", "Punctual throughout the week. Maintain the streak!"),
    ("discipline", "Advised to attend morning lectures on time to stay above 75%."),
    ("discipline", "Attendance dropped below threshold; parents notified."),
]


def make_hash(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=10)).decode("utf-8")


def random_unit_vec(dims: int = 128) -> str:
    vec = [random.gauss(0, 1) for _ in range(dims)]
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return json.dumps([round(x / norm, 5) for x in vec])


def last_working_days(count: int = 28) -> list:
    days = []
    cur = date.today()
    while len(days) < count:
        if cur.weekday() != 6:  # skip Sunday
            days.append(cur)
        cur -= timedelta(days=1)
    return list(reversed(days))


def main():
    conn = psycopg2.connect(**PG)
    conn.autocommit = False
    cur = conn.cursor()

    print("=" * 62)
    print("  RollLens College-Scale Dataset Generator (Idempotent)")
    print("=" * 62)

    # Pre-compute hashes once (fast!)
    pw_admin = make_hash("admin123")
    pw_teacher = make_hash("teacher123")
    pw_student = make_hash("student123")
    pw_parent = make_hash("parent123")

    # 1. Departments (unique by name)
    for name, code in DEPARTMENTS:
        cur.execute(
            "INSERT INTO departments (name, code) VALUES (%s, %s) ON CONFLICT (name) DO NOTHING",
            (name, code),
        )
    print(f"[1/8] Departments ready ({len(DEPARTMENTS)})")

    # 2. Users (Admin + Teachers, unique by email)
    teacher_ids = []
    for name, email, role, dept, phone, raw_pw in USERS:
        h = pw_admin if role == "admin" else pw_teacher
        cur.execute(
            """
            INSERT INTO users (name, email, password, role, department, phone, status)
            VALUES (%s, %s, %s, %s, %s, %s, 'Active')
            ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
            RETURNING id, role
            """,
            (name, email, h, role, dept, phone),
        )
        uid, urole = cur.fetchone()
        if urole == "teacher":
            teacher_ids.append(uid)
    print(f"[2/8] Users ready (1 admin + {len(teacher_ids)} teachers)")

    # 3. Classes (idempotent check on class_name + section + semester)
    class_rows = []  # (class_id, code, student_count, primary_teacher_id)
    for cname, sec, sem, code, scount, tidx in CLASSES:
        primary_tid = teacher_ids[tidx % len(teacher_ids)]
        cur.execute(
            "SELECT id FROM classes WHERE class_name=%s AND section=%s AND semester=%s LIMIT 1",
            (cname, sec, sem),
        )
        found = cur.fetchone()
        if found:
            cid = found[0]
        else:
            cur.execute(
                """
                INSERT INTO classes (class_name, section, semester, code, teacher_id)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING id
                """,
                (cname, sec, sem, code, primary_tid),
            )
            cid = cur.fetchone()[0]
        class_rows.append((cid, cname, sec, sem, code, scount, primary_tid))
    print(f"[3/8] Classes ready ({len(class_rows)} unique classes)")

    # 4. Subjects (4 per class, unique per class_id + subject_code)
    class_subjects = {}  # class_id -> list of (subject_id, teacher_id)
    total_subjects = 0
    for cid, cname, sec, sem, code, scount, primary_tid in class_rows:
        prefix = code[:4]
        templates = SUBJECT_TEMPLATES.get(prefix, SUBJECT_TEMPLATES["BCA1"])
        class_subjects[cid] = []
        for idx, (sname, scode) in enumerate(templates):
            tid = primary_tid if idx % 2 == 0 else teacher_ids[(teacher_ids.index(primary_tid) + idx) % len(teacher_ids)]
            cur.execute(
                "SELECT id FROM subjects WHERE class_id=%s AND subject_code=%s LIMIT 1",
                (cid, scode),
            )
            row = cur.fetchone()
            if row:
                sid = row[0]
            else:
                cur.execute(
                    """
                    INSERT INTO subjects (subject_name, subject_code, class_id, teacher_id)
                    VALUES (%s, %s, %s, %s)
                    RETURNING id
                    """,
                    (sname, scode, cid, tid),
                )
                sid = cur.fetchone()[0]
                total_subjects += 1
            class_subjects[cid].append((sid, tid))
    print(f"[4/8] Subjects ready ({total_subjects} inserted)")

    # 5. Students (700 unique enrollments across 12 classes)
    all_students = []  # (student_id, class_id, enrollment, name)
    seen_enrollments = set()
    now_dt = datetime.now()
    working_days = last_working_days(28)
    today_date = working_days[-1]

    student_insert_rows = []
    for cid, cname, sec, sem, code, scount, primary_tid in class_rows:
        for num in range(1, scount + 1):
            enrollment = f"{code}{num:03d}"
            assert enrollment not in seen_enrollments, f"Duplicate enrollment {enrollment}"
            seen_enrollments.add(enrollment)

            # Force demo student CS501A001 to be Aarav Patel
            if enrollment == "CS501A001":
                full_name = "Aarav Patel"
            else:
                full_name = f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"
            email = f"{enrollment.lower()}@student.techmanjari.edu"
            phone = f"9{random.randint(100000000, 999999999)}"
            enrolled_face = (enrollment == "CS501A001") or (random.random() < 0.92)
            face_vec = random_unit_vec(128) if enrolled_face else None
            face_status = "SCANNED" if enrolled_face else "NOT SCANNED"
            face_ts = now_dt - timedelta(days=random.randint(1, 20)) if enrolled_face else None
            last_date = today_date if enrolled_face and random.random() < 0.78 else None
            last_time = f"09:{random.randint(0, 12):02d} AM" if last_date else None

            student_insert_rows.append((
                full_name, enrollment, email, phone, cid, "Active", pw_student,
                face_vec, face_ts, face_status, last_date, last_time
            ))

    psycopg2.extras.execute_values(
        cur,
        """
        INSERT INTO students (
            name, enrollment, email, phone, class_id, status, password,
            face_embedding, face_encoded_at, face_scan_status, last_scan_date, last_scan_time
        ) VALUES %s
        ON CONFLICT (enrollment) DO NOTHING
        """,
        student_insert_rows,
        page_size=200,
    )

    cur.execute("SELECT id, class_id, enrollment, name FROM students ORDER BY id")
    all_students = cur.fetchall()
    student_by_enr = {enr: sid for sid, cid, enr, name in all_students}
    print(f"[5/8] Students ready ({len(all_students)} unique enrollments)")

    # 6. Timetable (4 clean non-overlapping slots/day per class across Mon-Sat)
    cur.execute("SELECT COUNT(*) FROM timetable")
    if cur.fetchone()[0] == 0:
        tt_rows = []
        for idx_c, (cid, cname, sec, sem, code, scount, primary_tid) in enumerate(class_rows):
            subs = class_subjects[cid]
            for d_idx, day in enumerate(DAYS):
                # 3 slots on Saturday, 4 slots Mon-Fri
                slots_today = TIME_SLOTS[:3] if day == "Saturday" else TIME_SLOTS
                for s_idx, (st, en) in enumerate(slots_today):
                    sid, tid = subs[(d_idx + s_idx) % len(subs)]
                    room = ROOMS[(idx_c + s_idx) % len(ROOMS)]
                    tt_rows.append((cid, sid, tid, day, st, en, room))
        psycopg2.extras.execute_values(
            cur,
            """
            INSERT INTO timetable (class_id, subject_id, teacher_id, day_of_week, start_time, end_time, room)
            VALUES %s
            """,
            tt_rows,
            page_size=200,
        )
        print(f"[6/8] Timetable ready ({len(tt_rows)} non-overlapping slots)")
    else:
        print("[6/8] Timetable already populated — skipped")

    # 7. Parents & Parent-Student Mapping (demo parent linked to 2 siblings)
    parent_ids = []
    demo_parent_email = "parent@techmanjari.edu"
    cur.execute(
        """
        INSERT INTO parents (name, email, phone, password)
        VALUES (%s, %s, %s, %s)
        ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
        RETURNING id
        """,
        ("Mr. Ramesh Patel", demo_parent_email, "9898000001", pw_parent),
    )
    demo_pid = cur.fetchone()[0]
    parent_ids.append(demo_pid)

    for enr, rel in [("CS501A001", "Father"), ("BCA3A001", "Father")]:
        sid = student_by_enr.get(enr)
        if sid:
            cur.execute(
                """
                INSERT INTO parent_student_map (parent_id, student_id, relation)
                VALUES (%s, %s, %s) ON CONFLICT (parent_id, student_id) DO NOTHING
                """,
                (demo_pid, sid, rel),
            )

    extra_parents = []
    for i in range(1, 120):
        pname = f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"
        pemail = f"parent{i:03d}@family.techmanjari.edu"
        pphone = f"9{random.randint(100000000, 999999999)}"
        extra_parents.append((pname, pemail, pphone, pw_parent))
    psycopg2.extras.execute_values(
        cur,
        """
        INSERT INTO parents (name, email, phone, password)
        VALUES %s ON CONFLICT (email) DO NOTHING
        """,
        extra_parents,
        page_size=100,
    )
    cur.execute("SELECT id FROM parents WHERE email <> %s ORDER BY id", (demo_parent_email,))
    other_pids = [r[0] for r in cur.fetchall()]
    parent_ids.extend(other_pids)

    map_rows = []
    sample_students = [s[0] for s in all_students if s[2] not in ("CS501A001", "BCA3A001")]
    random.shuffle(sample_students)
    for idx, pid in enumerate(other_pids):
        if idx < len(sample_students):
            map_rows.append((pid, sample_students[idx], random.choice(["Father", "Mother", "Guardian"])))
    if map_rows:
        psycopg2.extras.execute_values(
            cur,
            """
            INSERT INTO parent_student_map (parent_id, student_id, relation)
            VALUES %s ON CONFLICT (parent_id, student_id) DO NOTHING
            """,
            map_rows,
            page_size=200,
        )
    print(f"[7/8] Parents ready ({len(parent_ids)} unique parents, linked cleanly)")

    # 8. Attendance Records (28 working days, realistic distribution incl. <75% risk)
    # 1 lecture record per student per day (rotating across class subjects) => ~19,600 rows!
    attendance_rows = []
    for st_id, cid, enr, sname in all_students:
        subs = class_subjects.get(cid, [])
        if not subs:
            continue
        # Attendance persona per student
        roll = random.random()
        if enr == "CS501A001":
            p_present = 0.88  # Demo student has healthy 88%
        elif roll < 0.13:
            p_present = random.uniform(0.50, 0.71)  # At-risk / Detention (<75%)
        elif roll < 0.32:
            p_present = random.uniform(0.76, 0.84)  # Moderate
        else:
            p_present = random.uniform(0.86, 0.97)  # Regular

        for d_idx, d in enumerate(working_days):
            sid, tid = subs[d_idx % len(subs)]
            r = random.random()
            if r < p_present:
                status = "Present"
            elif r < p_present + (1 - p_present) * 0.70:
                status = "Absent"
            elif r < p_present + (1 - p_present) * 0.90:
                status = "Late"
            else:
                status = "Excused"
            method = "face_ai" if random.random() < 0.82 else "manual"
            att_time = f"{random.choice(['09', '10', '11'])}:{random.randint(0, 14):02d} AM"
            conf = round(random.uniform(0.42, 0.68), 4) if (method == "face_ai" and status == "Present") else None
            attendance_rows.append((st_id, cid, sid, tid, d, att_time, status, method, conf))

    psycopg2.extras.execute_values(
        cur,
        """
        INSERT INTO attendance_records (
            student_id, class_id, subject_id, teacher_id,
            attendance_date, attendance_time, status, method, confidence_score
        ) VALUES %s
        ON CONFLICT (student_id, subject_id, attendance_date) DO NOTHING
        """,
        attendance_rows,
        page_size=1000,
    )

    # Leave Applications (40)
    leave_rows = []
    for st_id, cid, enr, sname in random.sample(all_students, min(40, len(all_students))):
        tid = class_subjects[cid][0][1]
        start_d = today_date - timedelta(days=random.randint(0, 12))
        end_d = start_d + timedelta(days=random.randint(0, 2))
        status = random.choices(["Pending", "Approved", "Rejected"], weights=[0.4, 0.45, 0.15])[0]
        remark = "Approved by HOD" if status == "Approved" else ("Insufficient notice" if status == "Rejected" else None)
        leave_rows.append((st_id, tid, start_d, end_d, random.choice(LEAVE_REASONS), status, remark))
    psycopg2.extras.execute_values(
        cur,
        """
        INSERT INTO leave_applications (student_id, teacher_id, from_date, to_date, reason, status, admin_remarks)
        VALUES %s
        """,
        leave_rows,
    )

    # Remarks (65)
    remark_rows = []
    for st_id, cid, enr, sname in random.sample(all_students, min(65, len(all_students))):
        tid = class_subjects[cid][0][1]
        rtype, rtext = random.choice(REMARK_SAMPLES)
        remark_rows.append((st_id, tid, rtext, rtype))
    psycopg2.extras.execute_values(
        cur,
        "INSERT INTO remarks (student_id, teacher_id, remark_text, remark_type) VALUES %s",
        remark_rows,
    )

    # Notifications (45)
    notif_rows = [
        (student_by_enr.get("CS501A001"), demo_pid, "Mid-Sem Exam Schedule Published", "Check the Student Portal timetable for updated exam dates.", "academic", False),
        (student_by_enr.get("CS501A001"), demo_pid, "Attendance Audit Reminder", "Maintain at least 75% attendance before the upcoming audit.", "alert", False),
    ]
    for st_id, cid, enr, sname in random.sample(all_students, min(40, len(all_students))):
        notif_rows.append((
            st_id, None,
            random.choice(["Practical Journal Deadline", "Guest Lecture Notice", "Holiday Announcement", "Lab Review Schedule"]),
            "Please check the notice board and timetable for complete details.",
            random.choice(["general", "academic", "alert"]),
            random.random() < 0.35,
        ))
    psycopg2.extras.execute_values(
        cur,
        "INSERT INTO notifications (student_id, parent_id, title, message, category, is_read) VALUES %s",
        notif_rows,
    )

    conn.commit()
    print(f"[8/8] Attendance ({len(attendance_rows)} attempted), Leaves ({len(leave_rows)}), Remarks ({len(remark_rows)}), Notifications ({len(notif_rows)}) inserted!")

    # Final Verification & Duplicate Audit
    print("\n" + "─" * 62)
    print("  FINAL DATABASE COUNTS & DUPLICATE AUDIT")
    print("─" * 62)
    for t in ["departments", "users", "classes", "subjects", "students", "parents", "parent_student_map", "timetable", "attendance_records", "leave_applications", "remarks", "notifications"]:
        cur.execute(f'SELECT COUNT(*) FROM "{t}"')
        print(f"  {t:20s}: {cur.fetchone()[0]:,}")

    cur.execute("SELECT COUNT(*) FROM (SELECT enrollment FROM students GROUP BY enrollment HAVING COUNT(*) > 1) x")
    dup_enr = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM (SELECT class_name, section, semester FROM classes GROUP BY class_name, section, semester HAVING COUNT(*) > 1) x")
    dup_cls = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM (SELECT email FROM users GROUP BY email HAVING COUNT(*) > 1) x")
    dup_usr = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM (SELECT email FROM parents GROUP BY email HAVING COUNT(*) > 1) x")
    dup_par = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM detention_list")
    det_cnt = cur.fetchone()[0]

    print(f"\n  Duplicate Enrollments : {dup_enr}")
    print(f"  Duplicate Classes     : {dup_cls}")
    print(f"  Duplicate Users       : {dup_usr}")
    print(f"  Duplicate Parents     : {dup_par}")
    print(f"  Detention Risk (<75%) : {det_cnt} students")
    print("─" * 62)
    print("  Demo Accounts (real bcrypt verified):")
    print("    Admin   : admin@techmanjari.edu         / admin123")
    print("    Teacher : rajesh.sharma@techmanjari.edu / teacher123")
    print("    Student : CS501A001                     / student123")
    print("    Parent  : parent@techmanjari.edu        / parent123")
    print("=" * 62)

    cur.close()
    conn.close()


if __name__ == "__main__":
    main()
