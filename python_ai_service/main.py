"""
main.py — RollLens FastAPI AI Service (Phase 2)
==================================================
Replaces the legacy Flask app.py with an async FastAPI server backed by
PostgreSQL (asyncpg) and the standalone MultiFaceEngine.

Run with:
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

# Import config first so shared module paths are wired
from core.config import CORS_ORIGINS, HOST, PORT, UPLOAD_DIR
import pg_database
from multi_face_engine import get_multi_face_engine
from routers import attendance, auth, classroom_scan, dashboard, health, portals, students


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Warm up PostgreSQL connection pool and AI face models on startup."""
    try:
        await pg_database.get_pool()
        print("[Startup] PostgreSQL asyncpg pool initialized.")
    except Exception as exc:
        print(f"[Startup Warning] PostgreSQL pool unavailable: {exc}")

    try:
        get_multi_face_engine()
        print("[Startup] MultiFaceEngine (YuNet + SFace) warmed up.")
    except Exception as exc:
        print(f"[Startup Warning] MultiFaceEngine init failed: {exc}")

    yield

    await pg_database.close_pool()
    print("[Shutdown] PostgreSQL pool closed.")


app = FastAPI(
    title="RollLens AI Attendance Service",
    description="Async FastAPI backend for multi-face classroom recognition and PostgreSQL attendance.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded student profile photos
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# Plug in modular routers (each can be removed independently)
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(portals.router)
app.include_router(classroom_scan.router)
app.include_router(students.router)
app.include_router(attendance.router)


@app.get("/", response_class=HTMLResponse, include_in_schema=False)
async def root_redirect():
    """Redirect browsers visiting :8000 directly to the Rust Gateway UI on :8080."""
    return """<!DOCTYPE html><html><head><meta charset="utf-8"><title>Redirecting to RollLens Portal...</title>
<script>window.location.replace(window.location.protocol + '//' + window.location.hostname + ':8080');</script>
</head><body style="font-family:sans-serif;padding:40px;">
<h3>RollLens AI Backend (:8000)</h3>
<p>Redirecting to the Web Portal at <a id="lnk" href="http://localhost:8080">http://localhost:8080</a>...</p>
<script>document.getElementById('lnk').href = window.location.protocol + '//' + window.location.hostname + ':8080';</script>
</body></html>"""


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host=HOST, port=PORT, reload=True)
