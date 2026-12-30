<div align="center">

# RollLens

**One Classroom Photo. Entire Class Marked.**

An on-premises AI multi-face attendance & smart campus portal — recognize **20–50+ students** from a single classroom photo with **OpenCV YuNet + SFace**, powered by **Rust Axum**, **Python FastAPI**, **WebSockets**, and **PostgreSQL**.

![Rust](https://img.shields.io/badge/Rust-Axum%20Gateway-000000?logo=rust&logoColor=white)
![Python](https://img.shields.io/badge/Python-FastAPI-009688?logo=fastapi&logoColor=white)
![OpenCV](https://img.shields.io/badge/OpenCV-YuNet%20%2B%20SFace-5C3EE8?logo=opencv&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-On--Prem-4169E1?logo=postgresql&logoColor=white)
![i18n](https://img.shields.io/badge/Languages-EN%20%C2%B7%20%E0%A4%B9%E0%A4%BF%E0%A4%A8%E0%A5%8D%E0%A4%A6%E0%A5%80%20%C2%B7%20%E0%AA%97%E0%AB%81%E0%AA%9C%E0%AA%B0%E0%AA%BE%E0%AA%A4%E0%AB%80-F59E0B)
![License](https://img.shields.io/badge/License-MIT-22C55E)

</div>

---

## Why RollLens?

Traditional roll calls waste lecture time, QR codes get shared over chat, and cloud face APIs raise student privacy concerns. **RollLens** runs **100% locally on your campus server**: capture one photo via upload, mobile camera, webcam, or RTSP CCTV stream, match 128-d face embeddings against the selected class roster, and broadcast live updates to **Admin**, **Teacher**, **Student**, and **Parent** portals.

> *Tip: Add screenshots or a short demo GIF of the landing page and AI Multi-Face Scanner here to showcase the live UI.*

## Architecture

```mermaid
flowchart LR
    Browser["Web Portal (frontend/)<br/>EN · हिन्दी · ગુજરાતી · Light/Dark"]
    Gateway["Rust Axum Gateway (:8080)<br/>Static Server · Proxy · /ws/attendance"]
    AI["Python FastAPI Service (:8000)<br/>REST API · Auth · YuNet + SFace"]
    DB[("PostgreSQL<br/>Records · 128-d Embeddings")]

    Browser <-->|"HTTP / WebSocket"| Gateway
    Gateway <-->|"/api/* & /uploads/*"| AI
    AI <-->|"asyncpg Pool"| DB
```

## Active Production Stack

| Layer | Path | Port | Responsibility |
|---|---|---|---|
| **Web Frontend** | `frontend/` | Served by Rust | Landing page + Admin, Teacher, Student & Parent portals (EN · हिन्दी · ગુજરાતી, Light/Dark mode) |
| **API Gateway & WS** | `rust_gateway/` | `:8080` | Serves `frontend/`, proxies `/api/*` & `/uploads/*` to FastAPI, broadcasts `/ws/attendance`, exposes `/health` |
| **AI & REST Service** | `python_ai_service/` | `:8000` | Auth, CRUD, reporting, leaves, conflict-checked timetable, YuNet + SFace multi-face recognition |
| **Shared AI & DB Layer** | `student_face_system/` | — | Actively imported `database/pg_database.py`, `multi_face_engine.py`, `camera_adapters.py`, and ONNX `models/` |

## Roles & Key Capabilities

| Role | Highlights |
|---|---|
| **Admin** | Campus Overview KPIs & 75% benchmark chart, Faculty/Department/Parent management (link/unlink children), Classes & Subjects master–detail workspace, conflict-checked Timetable, campus-wide Notices, Detention list, and Backup AI Scanner |
| **Teacher** | Dashboard (`Count` / `Rate %` trend), AI Multi-Face Scanner (Upload / Mobile Camera / Webcam / RTSP CCTV), pre-filled Manual Roll Call with single-transaction Bulk & Undo, Student Edit / Face Re-enrollment, Reports Hub (filtered chart, pagination, filtered CSV), Detention recovery math, Leave review with remarks |
| **Student** | Attendance ring, 75% "What-If" Predictor, Today's Classes, Weekly Timetable grid, filterable Attendance History, Notices (`Mark all read`), online Leave Applications |
| **Parent** | Multi-child switcher pills, collapsible unread notices bar, clickable Monthly Attendance Calendar (subject-level day detail), Faculty Remarks, online Leave submission & tracked Leave History |

## Quick Start

### Prerequisites
- **Python 3.10+**
- **Rust / Cargo** (stable toolchain)
- **PostgreSQL**

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Jayvirsinh270/rolllens-attendance.git
cd rolllens-attendance
pip install -r requirements.txt
```

### 2. Set Up PostgreSQL
Create the database (default name `techmanjari`, configurable via `DATABASE_URL` / `PGDATABASE`), apply the schema, and optionally seed demo data:
```bash
psql -U postgres -c "CREATE DATABASE techmanjari;"
psql -U postgres -d techmanjari -f student_face_system/database/schema.sql

# Small test dataset (or run seed_college_dataset.py for a larger college-scale dataset)
python student_face_system/database/seed_test_data.py
```

### 3. Run the Portal
**Windows (recommended):**
```bat
launch_system.bat
```
Stop both services cleanly with:
```bat
stop_system.bat
```

**Manual / macOS / Linux:**
```bash
# Terminal 1 — FastAPI AI Service (:8000)
cd python_ai_service
python -m uvicorn main:app --host 0.0.0.0 --port 8000

# Terminal 2 — Rust Axum Gateway (:8080)
cd rust_gateway
cargo run --release
```

Open **http://localhost:8080** (FastAPI docs at **http://localhost:8000/docs**, combined health check at **http://localhost:8080/health**).

> After editing Python files in `python_ai_service/` or `student_face_system/database/pg_database.py`, restart the FastAPI service (`:8000`) so new routes load.

### Local Demo Logins *(after seeding)*

| Role | Login | Password |
|---|---|---|
| **Teacher** | `rajesh.sharma@techmanjari.edu` | `teacher123` |
| **Admin** | `admin@techmanjari.edu` | `admin123` |
| **Student** | `CS501A001` *(from `seed_college_dataset.py`)* | `student123` |
| **Parent** | `parent@techmanjari.edu` | `parent123` |

## Project Structure

```text
rolllens-attendance/
├── frontend/                  # HTML, CSS & JS multi-role web portal (EN/HI/GU)
├── rust_gateway/              # Axum HTTP proxy, static server & WebSocket hub (:8080)
├── python_ai_service/         # FastAPI routers, schemas, auth & AI endpoints (:8000)
├── student_face_system/
│   ├── database/              # pg_database.py, schema.sql & idempotent seed scripts
│   ├── models/                # OpenCV YuNet detector & SFace recognizer ONNX models
│   ├── multi_face_engine.py   # Multi-face detection & 128-d cosine matching engine
│   └── camera_adapters.py     # Webcam, upload & RTSP CCTV camera adapters
├── .env.example               # Environment variable template
├── launch_system.bat          # Portable Windows launcher
├── stop_system.bat            # Stops :8000 & :8080 cleanly on Windows
└── requirements.txt           # Active Python dependencies
```

*(Other files under `student_face_system/` such as legacy Flask test scripts are retained for reference only and are not served by the active Rust/FastAPI stack.)*

## Environment Configuration & Security Notes
- See [`.env.example`](.env.example) for all supported environment variables (`DATABASE_URL`, `PG*`, `TECHMANJARI_SECRET`, `TOKEN_TTL_SECONDS`, `FASTAPI_*`, `CORS_ORIGINS`, `COSINE_THRESHOLD`, `AI_SERVICE_URL`, `GATEWAY_PORT`, `FRONTEND_DIR`).
- Local dev fallbacks (`postgres:root`, default signing secret, and demo passwords above) are **strictly for local testing**. Override `DATABASE_URL` and `TECHMANJARI_SECRET` with strong values and rotate all demo accounts before any real or network-exposed deployment.
- Biometric face embeddings remain on-premises in PostgreSQL. Uploaded student photos under `student_face_system/uploads/` and local SQLite/build artifacts are excluded via `.gitignore`.

## Credits & License
- **License:** [MIT License](LICENSE) — © 2026 Jayvirsinh270
- **Sample Landing Photo:** *"Christ University focus group 6"* by [NSaad (WMF)](https://commons.wikimedia.org/wiki/User:NSaad_(WMF)), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), via [Wikimedia Commons](https://commons.wikimedia.org/w/index.php?curid=67092238) *(see [`frontend/assets/credits.json`](frontend/assets/credits.json))*.
