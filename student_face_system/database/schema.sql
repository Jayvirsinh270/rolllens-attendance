-- =============================================================================
-- RollLens Smart Attendance System
-- PostgreSQL 16 Schema (No pgvector required)
-- Phase 1: Database Upgrade from MySQL
-- =============================================================================
-- Face embeddings stored as JSONB (fast enough for up to ~1000 students).
-- Python does cosine matching (already working via numpy in multi_face_engine.py).
-- pgvector HNSW can be added later as optional optimization.
--
-- Run this ONCE:
--   psql -U postgres -c "CREATE DATABASE techmanjari;"
--   psql -U postgres -d techmanjari -f schema.sql
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- DEPARTMENTS
-- =============================================================================
CREATE TABLE IF NOT EXISTS departments (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    code        VARCHAR(20),
    created_at  TIMESTAMP DEFAULT NOW()
);

-- =============================================================================
-- USERS  (Admin, Teacher roles)
-- =============================================================================
CREATE TABLE IF NOT EXISTS users (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL,
    email           VARCHAR(150) NOT NULL UNIQUE,
    password        VARCHAR(255) NOT NULL,
    role            VARCHAR(20)  DEFAULT 'teacher' CHECK (role IN ('admin','teacher')),
    department      VARCHAR(100),
    phone           VARCHAR(20),
    profile_photo   VARCHAR(255),
    status          VARCHAR(20)  DEFAULT 'Active' CHECK (status IN ('Active','Inactive')),
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- =============================================================================
-- CLASSES
-- =============================================================================
CREATE TABLE IF NOT EXISTS classes (
    id          SERIAL PRIMARY KEY,
    class_name  VARCHAR(100) NOT NULL,
    section     VARCHAR(10),
    semester    VARCHAR(10),
    code        VARCHAR(30),
    teacher_id  INT REFERENCES users(id) ON DELETE SET NULL,
    created_at  TIMESTAMP DEFAULT NOW()
);

-- =============================================================================
-- SUBJECTS
-- =============================================================================
CREATE TABLE IF NOT EXISTS subjects (
    id              SERIAL PRIMARY KEY,
    subject_name    VARCHAR(150) NOT NULL,
    subject_code    VARCHAR(30),
    class_id        INT REFERENCES classes(id) ON DELETE CASCADE,
    teacher_id      INT REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMP DEFAULT NOW()
);

-- =============================================================================
-- STUDENTS
-- face_embedding: JSONB stores [0.051, -0.123, ...128 floats]
-- Fast enough for 1000 students via Python numpy cosine matching.
-- To upgrade to pgvector HNSW later:
--   ALTER TABLE students ADD COLUMN face_vec vector(128);
--   UPDATE students SET face_vec = face_embedding::text::vector;
-- =============================================================================
CREATE TABLE IF NOT EXISTS students (
    id                  SERIAL PRIMARY KEY,
    name                VARCHAR(100) NOT NULL,
    enrollment          VARCHAR(50)  NOT NULL UNIQUE,
    email               VARCHAR(150),
    phone               VARCHAR(20),
    class_id            INT REFERENCES classes(id) ON DELETE SET NULL,
    profile_photo       VARCHAR(255),
    image_path          VARCHAR(500),
    status              VARCHAR(20) DEFAULT 'Active' CHECK (status IN ('Active','Inactive','Suspended')),
    password            VARCHAR(255),

    -- Face biometric data as JSONB (no pgvector extension needed)
    face_embedding      JSONB,                   -- 128-d float array: [0.051, -0.123, ...]
    face_encoded_at     TIMESTAMP,
    face_scan_status    VARCHAR(20) DEFAULT 'NOT SCANNED',

    last_scan_date      DATE,
    last_scan_time      VARCHAR(20),
    created_at          TIMESTAMP DEFAULT NOW(),
    updated_at          TIMESTAMP DEFAULT NOW()
);

-- GIN index on JSONB for fast filtering
CREATE INDEX IF NOT EXISTS students_face_embedding_idx ON students USING GIN (face_embedding);
CREATE INDEX IF NOT EXISTS students_class_id_idx       ON students(class_id);
CREATE INDEX IF NOT EXISTS students_enrollment_idx     ON students(enrollment);
CREATE INDEX IF NOT EXISTS students_status_idx         ON students(status);

-- =============================================================================
-- LECTURE SESSIONS (replaces qr_sessions — method now 'face_ai')
-- =============================================================================
CREATE TABLE IF NOT EXISTS lecture_sessions (
    id              SERIAL PRIMARY KEY,
    session_uuid    UUID DEFAULT uuid_generate_v4() UNIQUE,
    teacher_id      INT REFERENCES users(id) ON DELETE CASCADE,
    class_id        INT REFERENCES classes(id) ON DELETE CASCADE,
    subject_id      INT REFERENCES subjects(id) ON DELETE CASCADE,
    method          VARCHAR(30) DEFAULT 'face_ai'
                        CHECK (method IN ('face_ai','manual','qr_legacy')),
    status          VARCHAR(20) DEFAULT 'Active'
                        CHECK (status IN ('Active','Ended','Cancelled')),
    started_at      TIMESTAMP DEFAULT NOW(),
    ended_at        TIMESTAMP,
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS lecture_sessions_class_active_idx
    ON lecture_sessions(class_id, status);

-- =============================================================================
-- ATTENDANCE RECORDS
-- =============================================================================
CREATE TABLE IF NOT EXISTS attendance_records (
    id                  SERIAL PRIMARY KEY,
    student_id          INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    class_id            INT REFERENCES classes(id) ON DELETE SET NULL,
    subject_id          INT REFERENCES subjects(id) ON DELETE SET NULL,
    teacher_id          INT REFERENCES users(id) ON DELETE SET NULL,
    lecture_session_id  INT REFERENCES lecture_sessions(id) ON DELETE SET NULL,
    attendance_date     DATE NOT NULL DEFAULT CURRENT_DATE,
    attendance_time     VARCHAR(20),
    status              VARCHAR(20) DEFAULT 'Present'
                            CHECK (status IN ('Present','Absent','Late','Excused')),
    method              VARCHAR(30) DEFAULT 'face_ai'
                            CHECK (method IN ('face_ai','manual','qr_legacy')),
    confidence_score    NUMERIC(5,4),
    remarks             TEXT,
    created_at          TIMESTAMP DEFAULT NOW(),

    UNIQUE (student_id, subject_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS attendance_date_idx    ON attendance_records(attendance_date);
CREATE INDEX IF NOT EXISTS attendance_student_idx ON attendance_records(student_id);
CREATE INDEX IF NOT EXISTS attendance_teacher_idx ON attendance_records(teacher_id);
CREATE INDEX IF NOT EXISTS attendance_class_idx   ON attendance_records(class_id);

-- =============================================================================
-- FACE ENTRIES  (biometric audit log)
-- =============================================================================
CREATE TABLE IF NOT EXISTS face_entries (
    id              SERIAL PRIMARY KEY,
    student_id      INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    teacher_id      INT REFERENCES users(id) ON DELETE SET NULL,
    scan_date       DATE NOT NULL DEFAULT CURRENT_DATE,
    scan_time       VARCHAR(20),
    status          VARCHAR(20) DEFAULT 'DONE',
    confidence      NUMERIC(5,4),
    created_at      TIMESTAMP DEFAULT NOW(),

    UNIQUE (student_id, scan_date)
);

-- =============================================================================
-- LEAVE APPLICATIONS
-- =============================================================================
CREATE TABLE IF NOT EXISTS leave_applications (
    id              SERIAL PRIMARY KEY,
    student_id      INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    teacher_id      INT REFERENCES users(id) ON DELETE SET NULL,
    from_date       DATE NOT NULL,
    to_date         DATE NOT NULL,
    reason          TEXT,
    document_path   VARCHAR(500),
    status          VARCHAR(20) DEFAULT 'Pending'
                        CHECK (status IN ('Pending','Approved','Rejected')),
    admin_remarks   TEXT,
    created_at      TIMESTAMP DEFAULT NOW()
);

-- =============================================================================
-- PARENTS
-- =============================================================================
CREATE TABLE IF NOT EXISTS parents (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL,
    email           VARCHAR(150) UNIQUE,
    phone           VARCHAR(20),
    password        VARCHAR(255),
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS parent_student_map (
    id          SERIAL PRIMARY KEY,
    parent_id   INT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
    student_id  INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    relation    VARCHAR(30) DEFAULT 'Parent',
    UNIQUE (parent_id, student_id)
);

-- =============================================================================
-- NOTIFICATIONS
-- =============================================================================
CREATE TABLE IF NOT EXISTS notifications (
    id          SERIAL PRIMARY KEY,
    student_id  INT REFERENCES students(id) ON DELETE CASCADE,
    parent_id   INT REFERENCES parents(id) ON DELETE CASCADE,
    title       VARCHAR(255) NOT NULL,
    message     TEXT,
    category    VARCHAR(50) DEFAULT 'general',
    is_read     BOOLEAN DEFAULT FALSE,
    created_at  TIMESTAMP DEFAULT NOW()
);

-- =============================================================================
-- TIMETABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS timetable (
    id          SERIAL PRIMARY KEY,
    class_id    INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    subject_id  INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    teacher_id  INT REFERENCES users(id) ON DELETE SET NULL,
    day_of_week VARCHAR(15) CHECK (day_of_week IN
                    ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
    start_time  TIME NOT NULL,
    end_time    TIME NOT NULL,
    room        VARCHAR(50),
    created_at  TIMESTAMP DEFAULT NOW()
);

-- =============================================================================
-- REMARKS
-- =============================================================================
CREATE TABLE IF NOT EXISTS remarks (
    id          SERIAL PRIMARY KEY,
    student_id  INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    teacher_id  INT REFERENCES users(id) ON DELETE SET NULL,
    remark_text TEXT NOT NULL,
    remark_type VARCHAR(30) DEFAULT 'general',
    created_at  TIMESTAMP DEFAULT NOW()
);

-- =============================================================================
-- VIEW: Detention List (< 75% attendance)
-- =============================================================================
CREATE OR REPLACE VIEW detention_list AS
SELECT
    s.id,
    s.name,
    s.enrollment,
    c.class_name,
    c.section,
    COUNT(ar.id) FILTER (WHERE ar.status = 'Present') AS present_count,
    COUNT(ar.id) AS total_count,
    ROUND(
        COUNT(ar.id) FILTER (WHERE ar.status = 'Present')::NUMERIC
        / NULLIF(COUNT(ar.id), 0) * 100, 1
    ) AS attendance_pct
FROM students s
JOIN classes c ON s.class_id = c.id
LEFT JOIN attendance_records ar ON ar.student_id = s.id
GROUP BY s.id, s.name, s.enrollment, c.class_name, c.section
HAVING ROUND(
    COUNT(ar.id) FILTER (WHERE ar.status = 'Present')::NUMERIC
    / NULLIF(COUNT(ar.id), 0) * 100, 1
) < 75
ORDER BY attendance_pct ASC;

-- =============================================================================
-- SEED: Default admin account  (password: admin123)
-- =============================================================================
INSERT INTO users (name, email, password, role)
VALUES (
    'System Admin',
    'admin@techmanjari.edu',
    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    'admin'
) ON CONFLICT (email) DO NOTHING;

SELECT 'RollLens schema created successfully (no pgvector required)!' AS status;
