# RollLens — Smart Campus & AI Attendance Portal

An on-premises multi-role attendance and academic portal built with **Rust Axum**, **Python FastAPI (OpenCV YuNet + SFace)**, and **PostgreSQL**.

## Active Production Stack

| Layer | Directory / File | Port | Purpose |
|---|---|---|---|
| **Web Frontend** | `frontend/` (`index.html`, `styles.css`, `app.js`) | Served by Rust | Landing page + Admin, Teacher, Student, and Parent portals (EN · हिन्दी · ગુજરાતી, Light/Dark mode) |
| **API Gateway & Static Server** | `rust_gateway/` | `:8080` | Serves `frontend/`, proxies `/api/*` and `/uploads/*` to FastAPI, handles `/ws/attendance` WebSocket broadcasts |
| **AI & REST Service** | `python_ai_service/` | `:8000` | Authentication, CRUD endpoints, reporting, leaves, timetable conflict checks, and YuNet + SFace 128-d face recognition |
| **Shared PostgreSQL Layer** | `student_face_system/database/pg_database.py` | — | Imported by `python_ai_service` for PostgreSQL pool & queries |

### Start / Stop
1. Install Python dependencies: `pip install -r requirements.txt`
2. Ensure **PostgreSQL** and **Rust / Cargo** are installed, create the database, and apply `student_face_system/database/schema.sql`
3. Optionally seed demo data: `python student_face_system/database/seed_test_data.py` (or `seed_college_dataset.py`)
4. **Start:** `launch_system.bat` (auto-detects `python` and uses the repo directory)
5. **Stop:** `stop_system.bat`
6. **Open:** `http://localhost:8080`

> After editing Python files in `python_ai_service/` or `student_face_system/database/pg_database.py`, restart the FastAPI service (`:8000`) so new routes load.

## Environment Configuration & Security Notes
- See [`.env.example`](.env.example) for all supported environment variables (`DATABASE_URL`, `PG*`, `TECHMANJARI_SECRET`, `CORS_ORIGINS`, `COSINE_THRESHOLD`, `GATEWAY_PORT`, etc.).
- Local dev fallbacks (`postgres:root`, default signing secret, and demo passwords such as `admin123` / `teacher123` / `student123` / `parent123`) are provided **strictly for local testing**. Override `DATABASE_URL` and `TECHMANJARI_SECRET` with strong values and rotate all demo accounts before any real or network-exposed deployment.
- Biometric face embeddings stay on-premises in PostgreSQL; uploaded photos under `student_face_system/uploads/` are excluded from Git via `.gitignore`.

## Legacy / Reference Directories (Not Served by Active Gateway)

| Directory | Notes |
|---|---|
| `Main Techmanjari Final/` | Legacy PHP/MySQL archive — do not edit for active portal changes |
| `student_face_system/` | Legacy Flask face scripts — **except** `database/pg_database.py` (which IS actively imported by `python_ai_service`) |
| `inspration/` | Design reference assets |

## Roles & Key Capabilities
- **Admin:** Campus Overview KPIs & 75% benchmark chart, Faculty/Department/Parent management (link/unlink children), Classes & Subjects master–detail workspace, Conflict-checked Timetable, Campus-wide Notices, Detention list, and Backup AI Scanner.
- **Teacher:** Dashboard (`Count` / `Rate %` trend), AI Multi-Face Scanner (Upload / Mobile Camera / Webcam / RTSP CCTV), Pre-filled Manual Roll Call with single-transaction Bulk & Undo, Student Edit / Face Re-enrollment, Reports Hub (filtered chart, pagination, filtered CSV), Detention recovery math & warnings, Leave review with remarks.
- **Student:** Attendance ring, 75% "What-If" Predictor, Today's Classes, Weekly Timetable grid, filterable Attendance History, Notices (`Mark all read`), Online Leave Applications.
- **Parent:** Multi-child switcher pills, collapsible unread notices bar, clickable Monthly Attendance Calendar (subject-level day detail), Faculty Remarks, Online Leave submission & tracked Leave History.
