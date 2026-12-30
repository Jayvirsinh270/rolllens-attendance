"""
pg_database.py — Async PostgreSQL Database Layer
=================================================
RollLens Smart Attendance System — Phase 1

Uses JSONB for face embeddings (no pgvector required).
Cosine similarity matching is done in Python via numpy (already fast enough
for up to ~1000 students; identical to current working system).

To upgrade to pgvector HNSW later (optional, for 10k+ students):
  pip install pgvector
  ALTER TABLE students ADD COLUMN face_vec vector(128);
  CREATE INDEX ... USING hnsw (...);

Zero coupling to Flask/FastAPI — works in any Python project.
"""

import os
import json
import asyncio
import numpy as np
from datetime import datetime, date
from typing import Optional, List, Dict, Any
from contextlib import asynccontextmanager

try:
    import asyncpg
except ImportError:
    raise ImportError("Run: pip install asyncpg")

# =============================================================================
# Configuration
# =============================================================================
POSTGRES_DSN = os.environ.get(
    "DATABASE_URL",
    "postgresql://postgres:root@localhost:5432/techmanjari"
)

# Face cosine similarity threshold (SFace calibration)
DEFAULT_COSINE_THRESHOLD = float(os.environ.get("COSINE_THRESHOLD", "0.365"))

# =============================================================================
# Connection Pool (Singleton)
# =============================================================================
_pool: Optional[asyncpg.Pool] = None


async def get_pool() -> asyncpg.Pool:
    """Returns or creates the global connection pool."""
    global _pool
    if _pool is None or _pool._closed:
        _pool = await asyncpg.create_pool(
            dsn=POSTGRES_DSN,
            min_size=5,
            max_size=20,
            command_timeout=30,
        )
    return _pool


@asynccontextmanager
async def db():
    """
    Context manager for a pooled connection.
    Usage:
        async with db() as conn:
            result = await conn.fetchrow("SELECT ...")
    """
    pool = await get_pool()
    async with pool.acquire() as conn:
        yield conn


async def close_pool():
    """Gracefully close all pool connections on shutdown."""
    global _pool
    if _pool and not _pool._closed:
        await _pool.close()
        _pool = None


# =============================================================================
# FACE MATCHING  (Python numpy — no pgvector needed)
# =============================================================================

def _cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    """Fast cosine similarity between two 128-d vectors."""
    a = np.array(vec_a, dtype=np.float32)
    b = np.array(vec_b, dtype=np.float32)
    dot = np.dot(a, b)
    norm = np.linalg.norm(a) * np.linalg.norm(b)
    return float(dot / norm) if norm > 0 else 0.0


def _match_face_in_gallery(
    query_embedding: List[float],
    gallery: List[Dict],
    cosine_threshold: float = DEFAULT_COSINE_THRESHOLD
) -> Optional[Dict]:
    """
    Find best matching student from a gallery list.
    Returns the best match above threshold, or None.
    gallery items must have 'face_encoding' key (list of 128 floats).
    """
    best_score = -1.0
    best_student = None

    for student in gallery:
        enc = student.get("face_encoding")
        if not enc or len(enc) != 128:
            continue
        score = _cosine_similarity(query_embedding, enc)
        if score > best_score:
            best_score = score
            best_student = student

    if best_student and best_score >= cosine_threshold:
        return {**best_student, "similarity": round(best_score, 4),
                "confidence_pct": round(min(100.0, best_score * 100 / 0.65), 1)}
    return None


# =============================================================================
# STUDENTS
# =============================================================================

async def get_class_student_embeddings(
    class_id: Optional[int] = None
) -> List[Dict[str, Any]]:
    """
    Fetch all active students with face embeddings for a class.
    Returns list of dicts with 'face_encoding' as a list of 128 floats.

    When class_id provided → only that class (99% accuracy, no cross-class confusion).
    """
    async with db() as conn:
        if class_id:
            rows = await conn.fetch("""
                SELECT id, name, enrollment, profile_photo, class_id,
                       face_embedding, face_scan_status
                FROM students
                WHERE class_id = $1
                  AND face_embedding IS NOT NULL
                  AND status = 'Active'
            """, int(class_id))
        else:
            rows = await conn.fetch("""
                SELECT id, name, enrollment, profile_photo, class_id,
                       face_embedding, face_scan_status
                FROM students
                WHERE face_embedding IS NOT NULL
                  AND status = 'Active'
            """)

    result = []
    for r in rows:
        emb_raw = r["face_embedding"]
        # asyncpg returns JSONB as a Python object already
        if isinstance(emb_raw, str):
            emb = json.loads(emb_raw)
        elif isinstance(emb_raw, list):
            emb = emb_raw
        else:
            continue

        result.append({
            "id":               r["id"],
            "student_id":       r["id"],
            "name":             r["name"],
            "enrollment":       r["enrollment"],
            "image_path":       r["profile_photo"],
            "class_id":         r["class_id"],
            "face_scan_status": r["face_scan_status"],
            "face_encoding":    emb,
        })
    return result


async def search_nearest_face_in_class(
    query_embedding: List[float],
    class_id: Optional[int] = None,
    cosine_threshold: float = DEFAULT_COSINE_THRESHOLD,
) -> List[Dict[str, Any]]:
    """
    Find the nearest matching student face.
    Fetches class gallery from DB, does cosine matching in Python.
    For 200 students: ~2ms. For 1000 students: ~8ms. Fast enough.
    """
    gallery = await get_class_student_embeddings(class_id)
    match = _match_face_in_gallery(query_embedding, gallery, cosine_threshold)
    return [match] if match else []


async def save_student_face_embedding(
    student_id: int,
    embedding: List[float]
) -> bool:
    """Save/update a 128-d face embedding for a student (stored as JSONB)."""
    async with db() as conn:
        await conn.execute("""
            UPDATE students
            SET face_embedding  = $1::jsonb,
                face_encoded_at = NOW(),
                face_scan_status = 'SCANNED'
            WHERE id = $2
        """, json.dumps(embedding), student_id)
    return True


async def register_student(
    name: str,
    enrollment: str,
    class_id: int,
    profile_photo: str,
    face_embedding: Optional[List[float]] = None,
    email: Optional[str] = None,
    phone: Optional[str] = None,
    password: Optional[str] = None,
) -> int:
    """Register a new student, optionally with their face embedding."""
    emb_json = json.dumps(face_embedding) if face_embedding else None
    async with db() as conn:
        row = await conn.fetchrow("""
            INSERT INTO students
                (name, enrollment, class_id, profile_photo, image_path,
                 face_embedding, face_encoded_at, face_scan_status,
                 email, phone, password)
            VALUES ($1, $2, $3, $4, $4,
                    $5::jsonb, $6, $7,
                    $8, $9, $10)
            RETURNING id
        """,
            name, enrollment, class_id, profile_photo,
            emb_json,
            datetime.now() if emb_json else None,
            'SCANNED' if emb_json else 'NOT SCANNED',
            email, phone, password
        )
    return row["id"]


async def get_student_by_enrollment(enrollment: str) -> Optional[Dict]:
    async with db() as conn:
        row = await conn.fetchrow(
            "SELECT * FROM students WHERE enrollment = $1", enrollment.upper()
        )
    return dict(row) if row else None


# =============================================================================
# ATTENDANCE
# =============================================================================

async def record_bulk_face_attendance(
    recognized_students: List[Dict],
    class_id: Optional[int],
    subject_id: Optional[int],
    teacher_id: Optional[int],
) -> Dict:
    """
    Records attendance for all students recognized in one classroom scan.
    Single transaction — atomically inserts all records.
    Skips duplicates silently (ON CONFLICT DO NOTHING).
    """
    today    = date.today()
    now_time = datetime.now().strftime("%I:%M %p")
    now_dt   = datetime.now()
    marked   = []

    async with db() as conn:
        async with conn.transaction():
            for student in recognized_students:
                s_id       = student.get("student_id") or student.get("id")
                confidence = student.get("similarity", 1.0)
                if not s_id:
                    continue
                try:
                    # 1. Biometric audit log
                    await conn.execute("""
                        INSERT INTO face_entries
                            (student_id, teacher_id, scan_date, scan_time, status, confidence)
                        VALUES ($1, $2, $3, $4, 'DONE', $5)
                        ON CONFLICT (student_id, scan_date) DO NOTHING
                    """, s_id, teacher_id, today, now_time, round(float(confidence), 4))

                    # 2. Main attendance record
                    await conn.execute("""
                        INSERT INTO attendance_records
                            (student_id, class_id, subject_id, teacher_id,
                             attendance_date, attendance_time, status, method,
                             confidence_score, remarks, created_at)
                        VALUES ($1, $2, $3, $4, $5, $6,
                                'Present', 'face_ai', $7, 'Biometric AI Verified', $8)
                        ON CONFLICT (student_id, subject_id, attendance_date) DO NOTHING
                    """, s_id, class_id, subject_id, teacher_id,
                         today, now_time, round(float(confidence), 4), now_dt)

                    # 3. Update student last scan
                    await conn.execute("""
                        UPDATE students
                        SET face_scan_status = 'DONE',
                            last_scan_date   = $1,
                            last_scan_time   = $2
                        WHERE id = $3
                    """, today, now_time, s_id)

                    marked.append(s_id)

                except Exception as ex:
                    print(f"[Attendance Warning] student_id={s_id}: {ex}")

    return {"marked_count": len(marked), "marked_student_ids": marked}


async def check_already_scanned_today(student_id: int) -> Optional[Dict]:
    """Check if student already has an attendance entry for today."""
    async with db() as conn:
        row = await conn.fetchrow("""
            SELECT scan_date, scan_time, status
            FROM face_entries
            WHERE student_id = $1 AND scan_date = CURRENT_DATE
        """, student_id)
    return dict(row) if row else None


async def get_today_attendance_for_class(class_id: int) -> List[Dict]:
    """Returns today's present students for a class — teacher live view."""
    async with db() as conn:
        rows = await conn.fetch("""
            SELECT s.id, s.name, s.enrollment,
                   ar.attendance_time, ar.confidence_score, ar.status
            FROM attendance_records ar
            JOIN students s ON ar.student_id = s.id
            WHERE ar.class_id = $1
              AND ar.attendance_date = CURRENT_DATE
            ORDER BY ar.attendance_time DESC
        """, class_id)
    return [dict(r) for r in rows]


# =============================================================================
# USERS / AUTH
# =============================================================================

async def get_teacher_by_email(email: str) -> Optional[Dict]:
    async with db() as conn:
        row = await conn.fetchrow(
            "SELECT * FROM users WHERE email = $1 AND status = 'Active'", email
        )
    return dict(row) if row else None


async def get_classes_list(teacher_id: Optional[int] = None) -> List[Dict]:
    async with db() as conn:
        if teacher_id:
            rows = await conn.fetch("""
                SELECT c.id, c.class_name, c.section, c.semester, c.code, c.teacher_id,
                       (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id AND st.status = 'Active') AS student_count,
                       (SELECT COUNT(*) FROM subjects sub2 WHERE sub2.class_id = c.id) AS subject_count
                FROM classes c
                WHERE c.teacher_id = $1
                   OR EXISTS (SELECT 1 FROM subjects s WHERE s.class_id = c.id AND s.teacher_id = $1)
                ORDER BY c.class_name, NULLIF(regexp_replace(COALESCE(c.semester, ''), '[^0-9]', '', 'g'), '')::int NULLS LAST, c.section
            """, teacher_id)
        else:
            rows = await conn.fetch("""
                SELECT c.id, c.class_name, c.section, c.semester, c.code, c.teacher_id,
                       (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id AND st.status = 'Active') AS student_count,
                       (SELECT COUNT(*) FROM subjects sub2 WHERE sub2.class_id = c.id) AS subject_count
                FROM classes c
                ORDER BY c.class_name, NULLIF(regexp_replace(COALESCE(c.semester, ''), '[^0-9]', '', 'g'), '')::int NULLS LAST, c.section
            """)
    return [dict(r) for r in rows]


async def get_subjects_list(teacher_id: Optional[int] = None) -> List[Dict]:
    async with db() as conn:
        if teacher_id:
            rows = await conn.fetch("""
                SELECT s.id, s.subject_name, s.subject_code, s.class_id,
                       s.teacher_id, COALESCE(u.name, '-') AS teacher_name,
                       c.class_name, c.section, c.semester
                FROM subjects s
                LEFT JOIN classes c ON s.class_id = c.id
                LEFT JOIN users u ON s.teacher_id = u.id
                WHERE s.teacher_id = $1
                ORDER BY s.subject_name, c.class_name, c.semester, c.section
            """, teacher_id)
        else:
            rows = await conn.fetch("""
                SELECT s.id, s.subject_name, s.subject_code, s.class_id,
                       s.teacher_id, COALESCE(u.name, '-') AS teacher_name,
                       c.class_name, c.section, c.semester
                FROM subjects s
                LEFT JOIN classes c ON s.class_id = c.id
                LEFT JOIN users u ON s.teacher_id = u.id
                ORDER BY s.subject_name, c.class_name, c.semester, c.section
            """)
    return [dict(r) for r in rows]


async def get_user_by_id(user_id: int) -> Optional[Dict]:
    async with db() as conn:
        row = await conn.fetchrow(
            "SELECT id, name, email, role, department, phone, status, created_at FROM users WHERE id = $1",
            user_id,
        )
    return dict(row) if row else None


async def create_user(
    name: str,
    email: str,
    password_hash: str,
    role: str = "teacher",
    department: Optional[str] = None,
    phone: Optional[str] = None,
) -> int:
    async with db() as conn:
        row = await conn.fetchrow("""
            INSERT INTO users (name, email, password, role, department, phone)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id
        """, name, email.lower().strip(), password_hash, role, department, phone)
    return row["id"]


async def get_all_students(class_id: Optional[int] = None) -> List[Dict[str, Any]]:
    """Fetch all active students (including unscanned) with class metadata."""
    async with db() as conn:
        if class_id:
            rows = await conn.fetch("""
                SELECT s.id, s.name, s.enrollment, s.email, s.phone,
                       s.class_id, s.profile_photo, s.face_scan_status,
                       s.last_scan_date, s.last_scan_time,
                       c.class_name, c.section, c.semester
                FROM students s
                LEFT JOIN classes c ON s.class_id = c.id
                WHERE s.status = 'Active' AND s.class_id = $1
                ORDER BY s.enrollment ASC
            """, int(class_id))
        else:
            rows = await conn.fetch("""
                SELECT s.id, s.name, s.enrollment, s.email, s.phone,
                       s.class_id, s.profile_photo, s.face_scan_status,
                       s.last_scan_date, s.last_scan_time,
                       c.class_name, c.section, c.semester
                FROM students s
                LEFT JOIN classes c ON s.class_id = c.id
                WHERE s.status = 'Active'
                ORDER BY s.enrollment ASC
            """)
    result = []
    for r in rows:
        item = dict(r)
        item["image_path"] = item.get("profile_photo")
        if item.get("last_scan_date"):
            item["last_scan_date"] = str(item["last_scan_date"])
        result.append(item)
    return result


async def get_dashboard_stats(teacher_id: Optional[int] = None) -> Dict[str, Any]:
    """Aggregate dashboard metrics, schedule, and today's recent scans."""
    today = date.today()
    async with db() as conn:
        if teacher_id:
            total_students = await conn.fetchval("""
                SELECT COUNT(DISTINCT s.id)
                FROM students s
                JOIN classes c ON s.class_id = c.id
                LEFT JOIN subjects sub ON c.id = sub.class_id
                WHERE s.status = 'Active' AND (c.teacher_id = $1 OR sub.teacher_id = $1)
            """, teacher_id) or 0

            total_classes = await conn.fetchval("""
                SELECT COUNT(DISTINCT c.id)
                FROM classes c
                LEFT JOIN subjects sub ON c.id = sub.class_id
                WHERE c.teacher_id = $1 OR sub.teacher_id = $1
            """, teacher_id) or 0

            att_row = await conn.fetchrow("""
                SELECT COUNT(*) AS total,
                       COUNT(*) FILTER (WHERE status = 'Present') AS present
                FROM attendance_records
                WHERE teacher_id = $1 AND attendance_date = $2
            """, teacher_id, today)

            pending_leaves = await conn.fetchval("""
                SELECT COUNT(*) FROM leave_applications
                WHERE teacher_id = $1 AND status = 'Pending'
            """, teacher_id) or 0

            schedule_rows = await conn.fetch("""
                SELECT DISTINCT sub.id AS subject_id,
                       COALESCE(sub.subject_name, c.class_name) AS subject_name,
                       COALESCE(sub.subject_code, c.code, '-') AS subject_code,
                       c.id AS class_id, c.class_name, c.section, c.semester
                FROM classes c
                LEFT JOIN subjects sub ON c.id = sub.class_id AND sub.teacher_id = $1
                WHERE c.teacher_id = $1 OR sub.teacher_id = $1
                ORDER BY c.class_name, c.section
            """, teacher_id)
        else:
            total_students = await conn.fetchval(
                "SELECT COUNT(*) FROM students WHERE status = 'Active'"
            ) or 0
            total_classes = await conn.fetchval("SELECT COUNT(*) FROM classes") or 0
            att_row = await conn.fetchrow("""
                SELECT COUNT(*) AS total,
                       COUNT(*) FILTER (WHERE status = 'Present') AS present
                FROM attendance_records
                WHERE attendance_date = $1
            """, today)
            pending_leaves = await conn.fetchval(
                "SELECT COUNT(*) FROM leave_applications WHERE status = 'Pending'"
            ) or 0
            schedule_rows = await conn.fetch("""
                SELECT sub.id AS subject_id,
                       COALESCE(sub.subject_name, c.class_name) AS subject_name,
                       COALESCE(sub.subject_code, c.code, '-') AS subject_code,
                       c.id AS class_id, c.class_name, c.section, c.semester
                FROM classes c
                LEFT JOIN subjects sub ON c.id = sub.class_id
                ORDER BY c.class_name, c.section
            """)

        recent_rows = await conn.fetch("""
            SELECT ar.id, s.name AS student_name, s.enrollment,
                   c.class_name, c.section,
                   COALESCE(sub.subject_name, '-') AS subject_name,
                   ar.attendance_time, ar.status, ar.method, ar.confidence_score
            FROM attendance_records ar
            JOIN students s ON ar.student_id = s.id
            LEFT JOIN classes c ON ar.class_id = c.id
            LEFT JOIN subjects sub ON ar.subject_id = sub.id
            WHERE ar.attendance_date = $1
            ORDER BY ar.created_at DESC
            LIMIT 12
        """, today)

    att_total = att_row["total"] if att_row else 0
    att_present = att_row["present"] if att_row else 0
    today_pct = round((att_present / att_total) * 100) if att_total > 0 else 0

    recent_scans = []
    for r in recent_rows:
        item = dict(r)
        if item.get("confidence_score") is not None:
            item["confidence_score"] = float(item["confidence_score"])
        recent_scans.append(item)

    return {
        "total_students": total_students,
        "total_classes": total_classes,
        "today_attendance_pct": today_pct,
        "today_present_count": att_present,
        "today_face_scans": att_total,
        "pending_leaves_count": pending_leaves,
        "schedule": [dict(r) for r in schedule_rows],
        "recent_scans": recent_scans,
    }


async def create_class(
    class_name: str,
    section: Optional[str],
    semester: Optional[str],
    code: Optional[str],
    teacher_id: Optional[int],
) -> int:
    async with db() as conn:
        row = await conn.fetchrow("""
            INSERT INTO classes (class_name, section, semester, code, teacher_id)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id
        """, class_name, section, semester, code, teacher_id)
    return row["id"]


async def update_student(
    student_id: int,
    name: str,
    enrollment: str,
    class_id: Optional[int],
    email: Optional[str] = None,
    phone: Optional[str] = None,
) -> bool:
    async with db() as conn:
        res = await conn.execute("""
            UPDATE students
            SET name = $1, enrollment = $2, class_id = $3,
                email = $4, phone = $5, updated_at = NOW()
            WHERE id = $6
        """, name, enrollment.upper().strip(), class_id, email, phone, student_id)
    return res != "UPDATE 0"


async def update_class(
    class_id: int,
    class_name: str,
    section: Optional[str],
    semester: Optional[str],
    code: Optional[str] = None,
    teacher_id: Optional[int] = None,
) -> bool:
    async with db() as conn:
        res = await conn.execute("""
            UPDATE classes
            SET class_name = $1, section = $2, semester = $3,
                code = COALESCE($4, code), teacher_id = COALESCE($5, teacher_id)
            WHERE id = $6
        """, class_name, section, semester, code, teacher_id, class_id)
    return res != "UPDATE 0"


async def delete_class(class_id: int) -> bool:
    async with db() as conn:
        res = await conn.execute("DELETE FROM classes WHERE id = $1", class_id)
    return res != "DELETE 0"


async def create_subject(
    subject_name: str,
    subject_code: Optional[str],
    class_id: int,
    teacher_id: Optional[int],
) -> int:
    async with db() as conn:
        row = await conn.fetchrow("""
            INSERT INTO subjects (subject_name, subject_code, class_id, teacher_id)
            VALUES ($1, $2, $3, $4)
            RETURNING id
        """, subject_name, subject_code, class_id, teacher_id)
    return row["id"]


async def update_subject(
    subject_id: int,
    subject_name: str,
    subject_code: Optional[str],
    class_id: int,
    teacher_id: Optional[int] = None,
) -> bool:
    async with db() as conn:
        res = await conn.execute("""
            UPDATE subjects
            SET subject_name = $1, subject_code = $2, class_id = $3,
                teacher_id = $4
            WHERE id = $5
        """, subject_name, subject_code, class_id, teacher_id, subject_id)
    return res != "UPDATE 0"


async def delete_subject(subject_id: int) -> bool:
    async with db() as conn:
        res = await conn.execute("DELETE FROM subjects WHERE id = $1", subject_id)
    return res != "DELETE 0"


async def get_attendance_report(
    class_id: Optional[int] = None,
    subject_id: Optional[int] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    limit: int = 200,
) -> List[Dict[str, Any]]:
    conditions = []
    params: List[Any] = []
    if class_id:
        params.append(class_id)
        conditions.append(f"ar.class_id = ${len(params)}")
    if subject_id:
        params.append(subject_id)
        conditions.append(f"ar.subject_id = ${len(params)}")
    if date_from:
        params.append(date_from)
        conditions.append(f"ar.attendance_date >= ${len(params)}")
    if date_to:
        params.append(date_to)
        conditions.append(f"ar.attendance_date <= ${len(params)}")

    where_sql = ("WHERE " + " AND ".join(conditions)) if conditions else ""
    params.append(limit)
    sql = f"""
        SELECT ar.id, ar.student_id, s.name AS student_name, s.enrollment,
               ar.class_id, c.class_name, c.section,
               ar.subject_id, COALESCE(sub.subject_name, '-') AS subject_name,
               ar.attendance_date, ar.attendance_time,
               ar.status, ar.method, ar.confidence_score, ar.remarks
        FROM attendance_records ar
        JOIN students s ON ar.student_id = s.id
        LEFT JOIN classes c ON ar.class_id = c.id
        LEFT JOIN subjects sub ON ar.subject_id = sub.id
        {where_sql}
        ORDER BY ar.attendance_date DESC, ar.created_at DESC
        LIMIT ${len(params)}
    """
    async with db() as conn:
        rows = await conn.fetch(sql, *params)
    result = []
    for r in rows:
        item = dict(r)
        if item.get("attendance_date"):
            item["attendance_date"] = str(item["attendance_date"])
        if item.get("confidence_score") is not None:
            item["confidence_score"] = float(item["confidence_score"])
        result.append(item)
    return result


async def get_manual_attendance_sheet(
    class_id: Optional[int],
    subject_id: Optional[int],
    attendance_date: date,
) -> List[Dict[str, Any]]:
    """Return class roster merged with existing attendance status for the given date/subject."""
    async with db() as conn:
        if class_id is not None:
            rows = await conn.fetch("""
                SELECT s.id, s.name, s.enrollment, s.class_id, s.image_path,
                       s.face_scan_status, c.class_name, c.section,
                       ar.status AS existing_status,
                       ar.method AS existing_method,
                       ar.attendance_time AS existing_time
                FROM students s
                LEFT JOIN classes c ON s.class_id = c.id
                LEFT JOIN LATERAL (
                    SELECT status, method, attendance_time
                    FROM attendance_records ar2
                    WHERE ar2.student_id = s.id
                      AND ar2.attendance_date = $2
                      AND (
                          ($3::int IS NOT NULL AND ar2.subject_id = $3::int)
                          OR ($3::int IS NULL AND ar2.subject_id IS NULL)
                      )
                    ORDER BY ar2.created_at DESC
                    LIMIT 1
                ) ar ON TRUE
                WHERE s.status = 'Active' AND s.class_id = $1
                ORDER BY s.name ASC
            """, class_id, attendance_date, subject_id)
        else:
            rows = await conn.fetch("""
                SELECT s.id, s.name, s.enrollment, s.class_id, s.image_path,
                       s.face_scan_status, c.class_name, c.section,
                       ar.status AS existing_status,
                       ar.method AS existing_method,
                       ar.attendance_time AS existing_time
                FROM students s
                LEFT JOIN classes c ON s.class_id = c.id
                LEFT JOIN LATERAL (
                    SELECT status, method, attendance_time
                    FROM attendance_records ar2
                    WHERE ar2.student_id = s.id
                      AND ar2.attendance_date = $1
                      AND (
                          ($2::int IS NOT NULL AND ar2.subject_id = $2::int)
                          OR ($2::int IS NULL AND ar2.subject_id IS NULL)
                      )
                    ORDER BY ar2.created_at DESC
                    LIMIT 1
                ) ar ON TRUE
                WHERE s.status = 'Active'
                ORDER BY s.name ASC
            """, attendance_date, subject_id)
    return [dict(r) for r in rows]


async def mark_manual_attendance(
    student_id: int,
    class_id: Optional[int],
    subject_id: Optional[int],
    teacher_id: Optional[int],
    attendance_date: date,
    status: str,
    remarks: Optional[str] = None,
) -> bool:
    now_time = datetime.now().strftime("%I:%M %p")
    async with db() as conn:
        if subject_id is None:
            existing_id = await conn.fetchval("""
                SELECT id FROM attendance_records
                WHERE student_id = $1 AND subject_id IS NULL AND attendance_date = $2
                LIMIT 1
            """, student_id, attendance_date)
            if existing_id:
                await conn.execute("""
                    UPDATE attendance_records
                    SET status = $1, method = 'manual', remarks = $2, attendance_time = $3,
                        class_id = COALESCE($4, class_id), teacher_id = COALESCE($5, teacher_id)
                    WHERE id = $6
                """, status, remarks or "Manual Entry", now_time, class_id, teacher_id, existing_id)
                return True
        await conn.execute("""
            INSERT INTO attendance_records
                (student_id, class_id, subject_id, teacher_id,
                 attendance_date, attendance_time, status, method, remarks)
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'manual', $8)
            ON CONFLICT (student_id, subject_id, attendance_date)
            DO UPDATE SET status = EXCLUDED.status,
                          method = 'manual',
                          remarks = EXCLUDED.remarks,
                          attendance_time = EXCLUDED.attendance_time
        """, student_id, class_id, subject_id, teacher_id,
             attendance_date, now_time, status, remarks or "Manual Entry")
    return True


async def bulk_mark_manual_attendance(
    entries: List[Dict[str, Any]],
    class_id: Optional[int],
    subject_id: Optional[int],
    teacher_id: Optional[int],
    attendance_date: date,
) -> int:
    """Persist multiple manual attendance updates in a single DB transaction."""
    if not entries:
        return 0
    now_time = datetime.now().strftime("%I:%M %p")
    saved = 0
    async with db() as conn:
        async with conn.transaction():
            for e in entries:
                sid = int(e["student_id"])
                st = e["status"]
                if st not in ("Present", "Absent", "Late", "Excused"):
                    continue
                rem = e.get("remarks") or "Bulk Manual Entry"
                if subject_id is None:
                    existing_id = await conn.fetchval("""
                        SELECT id FROM attendance_records
                        WHERE student_id = $1 AND subject_id IS NULL AND attendance_date = $2
                        LIMIT 1
                    """, sid, attendance_date)
                    if existing_id:
                        await conn.execute("""
                            UPDATE attendance_records
                            SET status = $1, method = 'manual', remarks = $2, attendance_time = $3,
                                class_id = COALESCE($4, class_id), teacher_id = COALESCE($5, teacher_id)
                            WHERE id = $6
                        """, st, rem, now_time, class_id, teacher_id, existing_id)
                        saved += 1
                        continue
                await conn.execute("""
                    INSERT INTO attendance_records
                        (student_id, class_id, subject_id, teacher_id,
                         attendance_date, attendance_time, status, method, remarks)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, 'manual', $8)
                    ON CONFLICT (student_id, subject_id, attendance_date)
                    DO UPDATE SET status = EXCLUDED.status,
                                  method = 'manual',
                                  remarks = EXCLUDED.remarks,
                                  attendance_time = EXCLUDED.attendance_time
                """, sid, class_id, subject_id, teacher_id,
                     attendance_date, now_time, st, rem)
                saved += 1
    return saved


async def get_detention_list() -> List[Dict[str, Any]]:
    async with db() as conn:
        rows = await conn.fetch("SELECT * FROM detention_list")
    result = []
    for r in rows:
        item = dict(r)
        if item.get("attendance_pct") is not None:
            item["attendance_pct"] = float(item["attendance_pct"])
        result.append(item)
    return result


# =============================================================================
# STUDENT & PARENT PORTALS + LEAVES
# =============================================================================

async def get_student_by_email_or_enrollment(identifier: str) -> Optional[Dict]:
    ident = identifier.strip()
    async with db() as conn:
        row = await conn.fetchrow("""
            SELECT s.*, c.class_name, c.section, c.semester
            FROM students s
            LEFT JOIN classes c ON s.class_id = c.id
            WHERE (LOWER(s.email) = LOWER($1) OR UPPER(s.enrollment) = UPPER($1))
              AND s.status = 'Active'
        """, ident)
    return dict(row) if row else None


async def get_student_by_id(student_id: int) -> Optional[Dict]:
    async with db() as conn:
        row = await conn.fetchrow("""
            SELECT s.id, s.name, s.enrollment, s.email, s.phone, s.class_id,
                   s.profile_photo, s.face_scan_status, s.last_scan_date, s.last_scan_time,
                   s.status, c.class_name, c.section, c.semester
            FROM students s
            LEFT JOIN classes c ON s.class_id = c.id
            WHERE s.id = $1
        """, student_id)
    if not row:
        return None
    item = dict(row)
    if item.get("last_scan_date"):
        item["last_scan_date"] = str(item["last_scan_date"])
    return item


async def get_parent_by_email(email: str) -> Optional[Dict]:
    async with db() as conn:
        row = await conn.fetchrow(
            "SELECT * FROM parents WHERE LOWER(email) = LOWER($1)", email.strip()
        )
    return dict(row) if row else None


async def get_parent_by_id(parent_id: int) -> Optional[Dict]:
    async with db() as conn:
        row = await conn.fetchrow(
            "SELECT id, name, email, phone, created_at FROM parents WHERE id = $1", parent_id
        )
    return dict(row) if row else None


async def get_student_portal_data(student_id: int) -> Dict[str, Any]:
    student = await get_student_by_id(student_id)
    if not student:
        return {}

    async with db() as conn:
        summary = await conn.fetchrow("""
            SELECT COUNT(*) AS total_count,
                   COUNT(*) FILTER (WHERE status = 'Present') AS present_count,
                   COUNT(*) FILTER (WHERE status = 'Late') AS late_count,
                   COUNT(*) FILTER (WHERE status = 'Absent') AS absent_count
            FROM attendance_records
            WHERE student_id = $1
        """, student_id)

        subject_rows = await conn.fetch("""
            SELECT COALESCE(sub.subject_name, 'General') AS subject_name,
                   COALESCE(sub.subject_code, '-') AS subject_code,
                   COUNT(ar.id) AS total_count,
                   COUNT(ar.id) FILTER (WHERE ar.status = 'Present') AS present_count
            FROM attendance_records ar
            LEFT JOIN subjects sub ON ar.subject_id = sub.id
            WHERE ar.student_id = $1
            GROUP BY sub.subject_name, sub.subject_code
            ORDER BY subject_name
        """, student_id)

        history_rows = await conn.fetch("""
            SELECT ar.attendance_date, ar.attendance_time, ar.status, ar.method,
                   ar.confidence_score, COALESCE(sub.subject_name, 'General') AS subject_name
            FROM attendance_records ar
            LEFT JOIN subjects sub ON ar.subject_id = sub.id
            WHERE ar.student_id = $1
            ORDER BY ar.attendance_date DESC, ar.created_at DESC
            LIMIT 30
        """, student_id)

        leave_rows = await conn.fetch("""
            SELECT id, from_date, to_date, reason, status, admin_remarks, created_at
            FROM leave_applications
            WHERE student_id = $1
            ORDER BY created_at DESC
            LIMIT 20
        """, student_id)

        notif_rows = await conn.fetch("""
            SELECT id, title, message, category, is_read, created_at
            FROM notifications
            WHERE student_id = $1
            ORDER BY created_at DESC
            LIMIT 15
        """, student_id)

        remark_rows = await conn.fetch("""
            SELECT r.id, r.remark_text, r.remark_type, r.created_at,
                   COALESCE(u.name, 'Faculty') AS teacher_name
            FROM remarks r
            LEFT JOIN users u ON r.teacher_id = u.id
            WHERE r.student_id = $1
            ORDER BY r.created_at DESC
            LIMIT 15
        """, student_id)

        tt_rows = await conn.fetch("""
            SELECT t.id, t.day_of_week, t.start_time, t.end_time, t.room,
                   sub.subject_name, sub.subject_code,
                   COALESCE(u.name, '-') AS teacher_name
            FROM timetable t
            JOIN subjects sub ON t.subject_id = sub.id
            LEFT JOIN users u ON t.teacher_id = u.id
            WHERE t.class_id = $1
            ORDER BY CASE t.day_of_week
                WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3
                WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 ELSE 7 END,
                t.start_time ASC
        """, student.get("class_id"))

    total = summary["total_count"] if summary else 0
    present = summary["present_count"] if summary else 0
    pct = round((present / total) * 100, 1) if total > 0 else 100.0

    subjects_breakdown = []
    for r in subject_rows:
        stotal = r["total_count"]
        spres = r["present_count"]
        subjects_breakdown.append({
            "subject_name": r["subject_name"],
            "subject_code": r["subject_code"],
            "total_count": stotal,
            "present_count": spres,
            "pct": round((spres / stotal) * 100, 1) if stotal > 0 else 100.0,
        })

    history = []
    for r in history_rows:
        item = dict(r)
        if item.get("attendance_date"):
            item["attendance_date"] = str(item["attendance_date"])
        if item.get("confidence_score") is not None:
            item["confidence_score"] = float(item["confidence_score"])
        history.append(item)

    leaves = []
    for r in leave_rows:
        item = dict(r)
        item["from_date"] = str(item["from_date"])
        item["to_date"] = str(item["to_date"])
        item["created_at"] = str(item["created_at"])[:16]
        leaves.append(item)

    notifications = []
    for r in notif_rows:
        item = dict(r)
        item["created_at"] = str(item["created_at"])[:16]
        notifications.append(item)

    remarks = []
    for r in remark_rows:
        item = dict(r)
        item["created_at"] = str(item["created_at"])[:16]
        remarks.append(item)

    timetable = []
    for r in tt_rows:
        item = dict(r)
        item["start_time"] = str(item["start_time"])[:5]
        item["end_time"] = str(item["end_time"])[:5]
        timetable.append(item)

    return {
        "student": student,
        "stats": {
            "total_count": total,
            "present_count": present,
            "late_count": summary["late_count"] if summary else 0,
            "absent_count": summary["absent_count"] if summary else 0,
            "attendance_pct": pct,
            "detention_risk": total > 0 and pct < 75.0,
        },
        "subjects": subjects_breakdown,
        "history": history,
        "leaves": leaves,
        "notifications": notifications,
        "remarks": remarks,
        "timetable": timetable,
    }


async def submit_leave_application(
    student_id: int,
    from_date: date,
    to_date: date,
    reason: str,
) -> int:
    async with db() as conn:
        teacher_id = await conn.fetchval("""
            SELECT c.teacher_id FROM students s
            JOIN classes c ON s.class_id = c.id
            WHERE s.id = $1
        """, student_id)
        row = await conn.fetchrow("""
            INSERT INTO leave_applications (student_id, teacher_id, from_date, to_date, reason)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id
        """, student_id, teacher_id, from_date, to_date, reason)
    return row["id"]


async def get_parent_portal_data(parent_id: int) -> Dict[str, Any]:
    parent = await get_parent_by_id(parent_id)
    if not parent:
        return {}
    async with db() as conn:
        child_rows = await conn.fetch("""
            SELECT psm.student_id, psm.relation
            FROM parent_student_map psm
            WHERE psm.parent_id = $1
        """, parent_id)
        notif_rows = await conn.fetch("""
            SELECT id, title, message, category, is_read, created_at
            FROM notifications
            WHERE parent_id = $1
            ORDER BY created_at DESC
            LIMIT 15
        """, parent_id)

    children = []
    for cr in child_rows:
        cdata = await get_student_portal_data(cr["student_id"])
        if cdata:
            cdata["relation"] = cr["relation"]
            children.append(cdata)

    notifications = []
    for r in notif_rows:
        item = dict(r)
        item["created_at"] = str(item["created_at"])[:16]
        notifications.append(item)

    return {
        "parent": {
            "id": parent["id"],
            "name": parent["name"],
            "email": parent["email"],
            "phone": parent.get("phone"),
        },
        "children": children,
        "notifications": notifications,
    }


async def get_leave_applications(teacher_id: Optional[int] = None) -> List[Dict[str, Any]]:
    async with db() as conn:
        if teacher_id:
            rows = await conn.fetch("""
                SELECT la.id, la.student_id, s.name AS student_name, s.enrollment,
                       c.class_name, c.section,
                       la.from_date, la.to_date, la.reason, la.status, la.admin_remarks, la.created_at
                FROM leave_applications la
                JOIN students s ON la.student_id = s.id
                LEFT JOIN classes c ON s.class_id = c.id
                WHERE la.teacher_id = $1 OR la.teacher_id IS NULL
                ORDER BY la.created_at DESC
            """, teacher_id)
        else:
            rows = await conn.fetch("""
                SELECT la.id, la.student_id, s.name AS student_name, s.enrollment,
                       c.class_name, c.section,
                       la.from_date, la.to_date, la.reason, la.status, la.admin_remarks, la.created_at
                FROM leave_applications la
                JOIN students s ON la.student_id = s.id
                LEFT JOIN classes c ON s.class_id = c.id
                ORDER BY la.created_at DESC
            """)
    res = []
    for r in rows:
        item = dict(r)
        item["from_date"] = str(item["from_date"])
        item["to_date"] = str(item["to_date"])
        item["created_at"] = str(item["created_at"])[:16]
        res.append(item)
    return res


async def update_leave_status(leave_id: int, status: str, admin_remarks: Optional[str] = None) -> bool:
    async with db() as conn:
        res = await conn.execute("""
            UPDATE leave_applications
            SET status = $1, admin_remarks = $2
            WHERE id = $3
        """, status, admin_remarks, leave_id)
    return res != "UPDATE 0"


# =============================================================================
# TIMETABLE, REMARKS, NOTIFICATIONS & ADMIN MANAGEMENT
# =============================================================================

async def get_timetable(
    class_id: Optional[int] = None,
    teacher_id: Optional[int] = None,
) -> List[Dict[str, Any]]:
    conditions = []
    params: List[Any] = []
    if class_id:
        params.append(class_id)
        conditions.append(f"t.class_id = ${len(params)}")
    if teacher_id:
        params.append(teacher_id)
        conditions.append(f"t.teacher_id = ${len(params)}")
    where_sql = ("WHERE " + " AND ".join(conditions)) if conditions else ""
    sql = f"""
        SELECT t.id, t.class_id, c.class_name, c.section,
               t.subject_id, sub.subject_name, sub.subject_code,
               t.teacher_id, COALESCE(u.name, '-') AS teacher_name,
               t.day_of_week, t.start_time, t.end_time, t.room
        FROM timetable t
        JOIN classes c ON t.class_id = c.id
        JOIN subjects sub ON t.subject_id = sub.id
        LEFT JOIN users u ON t.teacher_id = u.id
        {where_sql}
        ORDER BY CASE t.day_of_week
            WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3
            WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 ELSE 7 END,
            t.start_time ASC
    """
    async with db() as conn:
        rows = await conn.fetch(sql, *params)
    res = []
    for r in rows:
        item = dict(r)
        item["start_time"] = str(item["start_time"])[:5]
        item["end_time"] = str(item["end_time"])[:5]
        res.append(item)
    return res


async def check_timetable_conflict(
    day_of_week: str,
    start_time_val: Any,
    end_time_val: Any,
    class_id: int,
    room: Optional[str] = None,
    exclude_id: Optional[int] = None,
) -> Optional[str]:
    """Return a human-readable conflict description if slot overlaps class or room."""
    async with db() as conn:
        cls_row = await conn.fetchrow("""
            SELECT c.class_name, c.section, sub.subject_name, t.start_time, t.end_time
            FROM timetable t
            JOIN classes c ON t.class_id = c.id
            JOIN subjects sub ON t.subject_id = sub.id
            WHERE t.day_of_week = $1
              AND t.class_id = $2
              AND ($3::int IS NULL OR t.id <> $3::int)
              AND t.start_time < $5
              AND t.end_time > $4
            LIMIT 1
        """, day_of_week, class_id, exclude_id, start_time_val, end_time_val)
        if cls_row:
            return (
                f"Class overlap: {cls_row['class_name']} {cls_row['section'] or ''} already has "
                f"{cls_row['subject_name']} ({str(cls_row['start_time'])[:5]}–{str(cls_row['end_time'])[:5]})."
            )
        if room and room.strip():
            rm_row = await conn.fetchrow("""
                SELECT c.class_name, c.section, sub.subject_name, t.start_time, t.end_time
                FROM timetable t
                JOIN classes c ON t.class_id = c.id
                JOIN subjects sub ON t.subject_id = sub.id
                WHERE t.day_of_week = $1
                  AND LOWER(TRIM(COALESCE(t.room, ''))) = LOWER(TRIM($2))
                  AND ($3::int IS NULL OR t.id <> $3::int)
                  AND t.start_time < $5
                  AND t.end_time > $4
                LIMIT 1
            """, day_of_week, room, exclude_id, start_time_val, end_time_val)
            if rm_row:
                return (
                    f"Room conflict: Room {room.strip()} is booked by {rm_row['class_name']} "
                    f"({rm_row['subject_name']}, {str(rm_row['start_time'])[:5]}–{str(rm_row['end_time'])[:5]})."
                )
    return None


async def create_timetable_entry(
    class_id: int,
    subject_id: int,
    teacher_id: Optional[int],
    day_of_week: str,
    start_time_val: Any,
    end_time_val: Any,
    room: Optional[str] = None,
) -> int:
    async with db() as conn:
        row = await conn.fetchrow("""
            INSERT INTO timetable (class_id, subject_id, teacher_id, day_of_week, start_time, end_time, room)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id
        """, class_id, subject_id, teacher_id, day_of_week, start_time_val, end_time_val, room)
    return row["id"]


async def update_timetable_entry(
    entry_id: int,
    class_id: int,
    subject_id: int,
    teacher_id: Optional[int],
    day_of_week: str,
    start_time_val: Any,
    end_time_val: Any,
    room: Optional[str] = None,
) -> bool:
    async with db() as conn:
        res = await conn.execute("""
            UPDATE timetable
            SET class_id = $1, subject_id = $2, teacher_id = COALESCE($3, teacher_id),
                day_of_week = $4, start_time = $5, end_time = $6, room = $7
            WHERE id = $8
        """, class_id, subject_id, teacher_id, day_of_week, start_time_val, end_time_val, room, entry_id)
    return res != "UPDATE 0"


async def delete_timetable_entry(entry_id: int) -> bool:
    async with db() as conn:
        res = await conn.execute("DELETE FROM timetable WHERE id = $1", entry_id)
    return res != "DELETE 0"


async def get_remarks(student_id: Optional[int] = None) -> List[Dict[str, Any]]:
    async with db() as conn:
        if student_id:
            rows = await conn.fetch("""
                SELECT r.id, r.student_id, s.name AS student_name, s.enrollment,
                       r.remark_text, r.remark_type, r.created_at,
                       COALESCE(u.name, 'Faculty') AS teacher_name
                FROM remarks r
                JOIN students s ON r.student_id = s.id
                LEFT JOIN users u ON r.teacher_id = u.id
                WHERE r.student_id = $1
                ORDER BY r.created_at DESC
            """, student_id)
        else:
            rows = await conn.fetch("""
                SELECT r.id, r.student_id, s.name AS student_name, s.enrollment,
                       r.remark_text, r.remark_type, r.created_at,
                       COALESCE(u.name, 'Faculty') AS teacher_name
                FROM remarks r
                JOIN students s ON r.student_id = s.id
                LEFT JOIN users u ON r.teacher_id = u.id
                ORDER BY r.created_at DESC
                LIMIT 50
            """)
    res = []
    for r in rows:
        item = dict(r)
        item["created_at"] = str(item["created_at"])[:16]
        res.append(item)
    return res


async def create_remark(
    student_id: int,
    teacher_id: Optional[int],
    remark_text: str,
    remark_type: str = "general",
) -> int:
    async with db() as conn:
        row = await conn.fetchrow("""
            INSERT INTO remarks (student_id, teacher_id, remark_text, remark_type)
            VALUES ($1, $2, $3, $4)
            RETURNING id
        """, student_id, teacher_id, remark_text, remark_type)
    return row["id"]


async def update_remark(remark_id: int, remark_text: str, remark_type: str = "general") -> bool:
    async with db() as conn:
        res = await conn.execute("""
            UPDATE remarks SET remark_text = $1, remark_type = $2 WHERE id = $3
        """, remark_text, remark_type, remark_id)
    return res != "UPDATE 0"


async def delete_remark(remark_id: int) -> bool:
    async with db() as conn:
        res = await conn.execute("DELETE FROM remarks WHERE id = $1", remark_id)
    return res != "DELETE 0"


async def send_notification(
    title: str,
    message: str,
    category: str = "general",
    student_id: Optional[int] = None,
    class_id: Optional[int] = None,
    all_classes: bool = False,
) -> int:
    """Send notification to a specific student (and linked parents), one class, or all active students."""
    count = 0
    async with db() as conn:
        if student_id:
            await conn.execute("""
                INSERT INTO notifications (student_id, title, message, category)
                VALUES ($1, $2, $3, $4)
            """, student_id, title, message, category)
            count += 1
            parents = await conn.fetch(
                "SELECT parent_id FROM parent_student_map WHERE student_id = $1", student_id
            )
            for p in parents:
                await conn.execute("""
                    INSERT INTO notifications (parent_id, title, message, category)
                    VALUES ($1, $2, $3, $4)
                """, p["parent_id"], title, message, category)
        elif all_classes:
            students = await conn.fetch("SELECT id FROM students WHERE status = 'Active'")
            for st in students:
                await conn.execute("""
                    INSERT INTO notifications (student_id, title, message, category)
                    VALUES ($1, $2, $3, $4)
                """, st["id"], title, message, category)
                count += 1
            parents = await conn.fetch("SELECT id FROM parents")
            for p in parents:
                await conn.execute("""
                    INSERT INTO notifications (parent_id, title, message, category)
                    VALUES ($1, $2, $3, $4)
                """, p["id"], title, message, category)
        elif class_id:
            students = await conn.fetch(
                "SELECT id FROM students WHERE class_id = $1 AND status = 'Active'", class_id
            )
            for st in students:
                await conn.execute("""
                    INSERT INTO notifications (student_id, title, message, category)
                    VALUES ($1, $2, $3, $4)
                """, st["id"], title, message, category)
                count += 1
    return count


async def get_sent_notifications(limit: int = 30) -> List[Dict[str, Any]]:
    """Group broadcasted notifications by title/message/date for Faculty/Admin history."""
    async with db() as conn:
        rows = await conn.fetch("""
            SELECT MIN(id) AS id,
                   title,
                   message,
                   category,
                   COUNT(*) AS recipient_count,
                   MAX(created_at) AS created_at
            FROM notifications
            GROUP BY title, message, category, DATE_TRUNC('minute', created_at)
            ORDER BY MAX(created_at) DESC
            LIMIT $1
        """, limit)
    res = []
    for r in rows:
        item = dict(r)
        item["created_at"] = str(item["created_at"])[:16]
        res.append(item)
    return res


async def mark_notification_read(notif_id: int) -> bool:
    async with db() as conn:
        res = await conn.execute("UPDATE notifications SET is_read = TRUE WHERE id = $1", notif_id)
    return res != "UPDATE 0"


async def list_users() -> List[Dict[str, Any]]:
    async with db() as conn:
        rows = await conn.fetch("""
            SELECT id, name, email, role, department, phone, status, created_at
            FROM users
            ORDER BY role ASC, name ASC
        """)
    res = []
    for r in rows:
        item = dict(r)
        item["created_at"] = str(item["created_at"])[:10]
        res.append(item)
    return res


async def update_user(
    user_id: int,
    name: str,
    role: str,
    department: Optional[str] = None,
    phone: Optional[str] = None,
    status: str = "Active",
    password_hash: Optional[str] = None,
) -> bool:
    async with db() as conn:
        if password_hash:
            res = await conn.execute("""
                UPDATE users
                SET name = $1, role = $2, department = $3, phone = $4,
                    status = $5, password = $6, updated_at = NOW()
                WHERE id = $7
            """, name, role, department, phone, status, password_hash, user_id)
        else:
            res = await conn.execute("""
                UPDATE users
                SET name = $1, role = $2, department = $3, phone = $4,
                    status = $5, updated_at = NOW()
                WHERE id = $6
            """, name, role, department, phone, status, user_id)
    return res != "UPDATE 0"


async def update_own_profile(role: str, account_id: int, name: str, phone: Optional[str] = None) -> bool:
    table = "students" if role == "student" else ("parents" if role == "parent" else "users")
    async with db() as conn:
        if table in ("users", "students"):
            res = await conn.execute(
                f"UPDATE {table} SET name = $1, phone = $2, updated_at = NOW() WHERE id = $3",
                name, phone, account_id,
            )
        else:
            res = await conn.execute(
                f"UPDATE {table} SET name = $1, phone = $2 WHERE id = $3",
                name, phone, account_id,
            )
    return res != "UPDATE 0"


async def delete_user(user_id: int) -> bool:
    async with db() as conn:
        res = await conn.execute("DELETE FROM users WHERE id = $1", user_id)
    return res != "DELETE 0"


async def list_departments() -> List[Dict[str, Any]]:
    async with db() as conn:
        rows = await conn.fetch("SELECT id, name, code, created_at FROM departments ORDER BY name")
    return [dict(r) for r in rows]


async def create_department(name: str, code: Optional[str] = None) -> int:
    async with db() as conn:
        row = await conn.fetchrow("""
            INSERT INTO departments (name, code) VALUES ($1, $2) RETURNING id
        """, name, code)
    return row["id"]


async def delete_department(dept_id: int) -> bool:
    async with db() as conn:
        res = await conn.execute("DELETE FROM departments WHERE id = $1", dept_id)
    return res != "DELETE 0"


async def get_password_hash_for_account(role: str, account_id: int) -> Optional[str]:
    table = "students" if role == "student" else ("parents" if role == "parent" else "users")
    async with db() as conn:
        row = await conn.fetchrow(f"SELECT password FROM {table} WHERE id = $1", account_id)
    return row["password"] if row else None


async def update_account_password(role: str, account_id: int, new_hash: str) -> bool:
    table = "students" if role == "student" else ("parents" if role == "parent" else "users")
    async with db() as conn:
        if table in ("users", "students"):
            res = await conn.execute(
                f"UPDATE {table} SET password = $1, updated_at = NOW() WHERE id = $2",
                new_hash, account_id,
            )
        else:
            res = await conn.execute(
                f"UPDATE {table} SET password = $1 WHERE id = $2",
                new_hash, account_id,
            )
    return res != "UPDATE 0"


async def list_parents() -> List[Dict[str, Any]]:
    async with db() as conn:
        parents = await conn.fetch(
            "SELECT id, name, email, phone, created_at FROM parents ORDER BY name ASC"
        )
        links = await conn.fetch("""
            SELECT psm.parent_id, s.id AS student_id, s.name AS student_name,
                   s.enrollment, psm.relation
            FROM parent_student_map psm
            JOIN students s ON psm.student_id = s.id
        """)
    links_by_parent: Dict[int, List[Dict[str, Any]]] = {}
    for l in links:
        links_by_parent.setdefault(l["parent_id"], []).append(dict(l))
    res = []
    for p in parents:
        item = dict(p)
        item["created_at"] = str(item["created_at"])[:10]
        item["children"] = links_by_parent.get(p["id"], [])
        res.append(item)
    return res


async def create_parent(
    name: str,
    email: str,
    phone: Optional[str],
    password_hash: str,
) -> int:
    async with db() as conn:
        row = await conn.fetchrow("""
            INSERT INTO parents (name, email, phone, password)
            VALUES ($1, $2, $3, $4)
            RETURNING id
        """, name, email.lower().strip(), phone, password_hash)
    return row["id"]


async def link_parent_student(parent_id: int, student_id: int, relation: str = "Parent") -> bool:
    async with db() as conn:
        await conn.execute("""
            INSERT INTO parent_student_map (parent_id, student_id, relation)
            VALUES ($1, $2, $3)
            ON CONFLICT (parent_id, student_id) DO UPDATE SET relation = EXCLUDED.relation
        """, parent_id, student_id, relation)
    return True


async def unlink_parent_student(parent_id: int, student_id: int) -> bool:
    async with db() as conn:
        res = await conn.execute(
            "DELETE FROM parent_student_map WHERE parent_id = $1 AND student_id = $2",
            parent_id, student_id,
        )
    return res != "DELETE 0"


async def get_parent_leaves(parent_id: int) -> List[Dict[str, Any]]:
    async with db() as conn:
        rows = await conn.fetch("""
            SELECT la.id, la.student_id, s.name AS student_name, s.enrollment,
                   la.from_date, la.to_date, la.reason, la.status, la.admin_remarks, la.created_at
            FROM leave_applications la
            JOIN parent_student_map psm ON psm.student_id = la.student_id
            JOIN students s ON s.id = la.student_id
            WHERE psm.parent_id = $1
            ORDER BY la.created_at DESC
        """, parent_id)
    res = []
    for r in rows:
        item = dict(r)
        item["from_date"] = str(item["from_date"])
        item["to_date"] = str(item["to_date"])
        item["created_at"] = str(item["created_at"])[:16]
        res.append(item)
    return res


async def get_day_attendance_details(student_id: int, target_date: date) -> List[Dict[str, Any]]:
    async with db() as conn:
        rows = await conn.fetch("""
            SELECT ar.id, ar.attendance_date, ar.attendance_time, ar.status, ar.method,
                   COALESCE(sub.subject_name, 'General') AS subject_name,
                   ar.remarks
            FROM attendance_records ar
            LEFT JOIN subjects sub ON ar.subject_id = sub.id
            WHERE ar.student_id = $1 AND ar.attendance_date = $2
            ORDER BY ar.created_at ASC
        """, student_id, target_date)
    res = []
    for r in rows:
        item = dict(r)
        item["attendance_date"] = str(item["attendance_date"])
        res.append(item)
    return res


async def delete_parent(parent_id: int) -> bool:
    async with db() as conn:
        res = await conn.execute("DELETE FROM parents WHERE id = $1", parent_id)
    return res != "DELETE 0"


async def get_attendance_analytics(
    teacher_id: Optional[int] = None,
    days: int = 14,
    class_id: Optional[int] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
) -> Dict[str, Any]:
    """Return daily attendance trend, status breakdown, and class-wise attendance % for Chart.js."""
    conds = []
    params: List[Any] = []
    if teacher_id:
        params.append(teacher_id)
        conds.append(f"teacher_id = ${len(params)}")
    if class_id:
        params.append(class_id)
        conds.append(f"class_id = ${len(params)}")
    if date_from:
        params.append(date_from)
        conds.append(f"attendance_date >= ${len(params)}")
    if date_to:
        params.append(date_to)
        conds.append(f"attendance_date <= ${len(params)}")

    trend_conds = list(conds)
    trend_params = list(params)
    if not date_from:
        trend_params.append(days)
        trend_conds.append(f"attendance_date >= CURRENT_DATE - (${len(trend_params)}::int * INTERVAL '1 day')")

    status_where = ("WHERE " + " AND ".join(conds)) if conds else ""
    trend_where = ("WHERE " + " AND ".join(trend_conds)) if trend_conds else ""

    class_join_conds = ["ar.class_id = c.id"]
    class_params: List[Any] = []
    if teacher_id:
        class_params.append(teacher_id)
        class_join_conds.append(f"ar.teacher_id = ${len(class_params)}")
    if date_from:
        class_params.append(date_from)
        class_join_conds.append(f"ar.attendance_date >= ${len(class_params)}")
    if date_to:
        class_params.append(date_to)
        class_join_conds.append(f"ar.attendance_date <= ${len(class_params)}")
    class_where = ""
    if class_id:
        class_params.append(class_id)
        class_where = f"WHERE c.id = ${len(class_params)}"

    async with db() as conn:
        trend_rows = await conn.fetch(f"""
            SELECT attendance_date,
                   COUNT(*) FILTER (WHERE status = 'Present') AS present_count,
                   COUNT(*) FILTER (WHERE status = 'Absent') AS absent_count,
                   COUNT(*) FILTER (WHERE status = 'Late') AS late_count
            FROM attendance_records
            {trend_where}
            GROUP BY attendance_date
            ORDER BY attendance_date ASC
        """, *trend_params)

        status_row = await conn.fetchrow(f"""
            SELECT COUNT(*) FILTER (WHERE status = 'Present') AS present_count,
                   COUNT(*) FILTER (WHERE status = 'Absent') AS absent_count,
                   COUNT(*) FILTER (WHERE status = 'Late') AS late_count,
                   COUNT(*) FILTER (WHERE status = 'Excused') AS excused_count
            FROM attendance_records
            {status_where}
        """, *params)

        class_rows = await conn.fetch(f"""
            SELECT c.id AS class_id, c.class_name, c.section, c.semester,
                   COUNT(ar.id) AS total_count,
                   COUNT(ar.id) FILTER (WHERE ar.status = 'Present') AS present_count
            FROM classes c
            LEFT JOIN attendance_records ar ON {' AND '.join(class_join_conds)}
            {class_where}
            GROUP BY c.id, c.class_name, c.section, c.semester
            ORDER BY c.class_name, c.semester, c.section
        """, *class_params)

    daily_trend = [
        {
            "date": str(r["attendance_date"]),
            "present": r["present_count"],
            "absent": r["absent_count"],
            "late": r["late_count"],
        }
        for r in trend_rows
    ]

    status_breakdown = {
        "Present": status_row["present_count"] if status_row else 0,
        "Absent": status_row["absent_count"] if status_row else 0,
        "Late": status_row["late_count"] if status_row else 0,
        "Excused": status_row["excused_count"] if status_row else 0,
    }

    class_rates = []
    for r in class_rows:
        tot = r["total_count"]
        pres = r["present_count"]
        class_rates.append({
            "class_id": r.get("class_id"),
            "label": f"{r['class_name']} {r['section'] or ''}".strip() + (f" (S{r['semester']})" if r.get("semester") else ""),
            "semester": r.get("semester"),
            "pct": round((pres / tot) * 100, 1) if tot > 0 else 0.0,
            "total": tot,
        })

    return {
        "daily_trend": daily_trend,
        "status_breakdown": status_breakdown,
        "class_rates": class_rates,
    }


async def get_monthly_attendance_calendar(
    student_id: int,
    year: int,
    month: int,
) -> Dict[str, Any]:
    """Build a full monthly calendar grid for a student (Present/Absent/Late/Weekend/Upcoming)."""
    import calendar
    first_weekday, num_days = calendar.monthrange(year, month)  # Monday=0 .. Sunday=6
    start_dt = date(year, month, 1)
    end_dt = date(year, month, num_days)
    today = date.today()

    async with db() as conn:
        rows = await conn.fetch("""
            SELECT attendance_date, status
            FROM attendance_records
            WHERE student_id = $1
              AND attendance_date >= $2
              AND attendance_date <= $3
        """, student_id, start_dt, end_dt)

    status_by_day: Dict[int, str] = {}
    priority = {"Present": 4, "Late": 3, "Excused": 2, "Absent": 1}
    for r in rows:
        d = r["attendance_date"].day
        st = r["status"]
        if d not in status_by_day or priority.get(st, 0) > priority.get(status_by_day[d], 0):
            status_by_day[d] = st

    days = []
    for day_num in range(1, num_days + 1):
        cur = date(year, month, day_num)
        if day_num in status_by_day:
            st = status_by_day[day_num]
        elif cur > today:
            st = "Upcoming"
        elif cur.weekday() == 6:  # Sunday
            st = "Weekend"
        else:
            st = "NoRecord"
        days.append({"day": day_num, "date": str(cur), "status": st})

    return {
        "year": year,
        "month": month,
        "month_name": calendar.month_name[month],
        "first_weekday": (first_weekday + 1) % 7,  # Sunday=0 .. Saturday=6 for calendar UI
        "days": days,
    }


async def verify_parent_owns_student(parent_id: int, student_id: int) -> bool:
    async with db() as conn:
        row = await conn.fetchrow(
            "SELECT 1 FROM parent_student_map WHERE parent_id = $1 AND student_id = $2",
            parent_id, student_id,
        )
    return row is not None


async def mark_all_parent_notifications_read(parent_id: int) -> int:
    async with db() as conn:
        res = await conn.execute(
            "UPDATE notifications SET is_read = TRUE WHERE parent_id = $1 AND is_read = FALSE",
            parent_id,
        )
    try:
        return int(res.split()[-1])
    except Exception:
        return 0


# =============================================================================
# SELF-TEST  (python pg_database.py)
# =============================================================================

async def _run_tests():
    print("\n" + "=" * 55)
    print("  pg_database.py — PostgreSQL Connection Test")
    print("=" * 55)

    print("\n[1] Connecting to PostgreSQL...")
    try:
        await get_pool()
        print("    ✓ Connection pool ready")
    except Exception as e:
        print(f"    ✗ Failed: {e}")
        print("    Make sure PostgreSQL is running and 'techmanjari' database exists.")
        return

    print("\n[2] Checking tables...")
    async with db() as conn:
        for table in ["users", "classes", "subjects", "students", "attendance_records"]:
            try:
                count = await conn.fetchval(f"SELECT COUNT(*) FROM {table}")
                print(f"    {table:<25} {count:>5} rows")
            except Exception as e:
                print(f"    {table:<25} ERROR: {e}")

    print("\n[3] Face embedding format check...")
    async with db() as conn:
        sample = await conn.fetchrow(
            "SELECT id, name, face_embedding FROM students WHERE face_embedding IS NOT NULL LIMIT 1"
        )
        if sample:
            emb = sample["face_embedding"]
            if isinstance(emb, list):
                print(f"    ✓ JSONB embedding found: student='{sample['name']}', dims={len(emb)}")
            else:
                print(f"    ✓ Embedding found (raw type: {type(emb).__name__})")
        else:
            print("    (no face embeddings yet — register students first)")

    print("\n[4] Cosine match speed test...")
    import time
    gallery = await get_class_student_embeddings()
    if gallery:
        test_vec = gallery[0]["face_encoding"]
        start = time.perf_counter()
        for _ in range(10):
            _match_face_in_gallery(test_vec, gallery)
        elapsed_ms = round((time.perf_counter() - start) * 100, 2)  # avg per call
        print(f"    ✓ Match over {len(gallery)} students: {elapsed_ms}ms avg")
    else:
        print("    (no students with embeddings yet)")

    print("\n[5] Closing pool...")
    await close_pool()
    print("    ✓ Done\n")


if __name__ == "__main__":
    asyncio.run(_run_tests())
