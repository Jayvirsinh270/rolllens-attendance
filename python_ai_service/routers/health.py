"""
routers/health.py — Service Health & Readiness Endpoints
========================================================
"""

from fastapi import APIRouter
import pg_database
from multi_face_engine import get_multi_face_engine

router = APIRouter(tags=["Health"])


@router.get("/health")
async def health_check():
    """Check PostgreSQL pool and AI Face Engine readiness."""
    db_ok = False
    db_error = None
    try:
        async with pg_database.db() as conn:
            await conn.fetchval("SELECT 1")
        db_ok = True
    except Exception as exc:
        db_error = str(exc)

    engine_ok = False
    engine_error = None
    try:
        engine = get_multi_face_engine()
        engine_ok = engine is not None
    except Exception as exc:
        engine_error = str(exc)

    return {
        "status": "ok" if (db_ok and engine_ok) else "degraded",
        "service": "rolllens-python-ai",
        "database": {"connected": db_ok, "error": db_error},
        "ai_engine": {"ready": engine_ok, "error": engine_error},
    }
