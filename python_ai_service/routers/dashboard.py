"""
routers/dashboard.py — Teacher & Admin Dashboard Stats Router
=============================================================
"""

from datetime import date
from typing import Optional
from fastapi import APIRouter, Query

import pg_database

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/stats")
async def dashboard_stats(teacher_id: Optional[int] = Query(None)):
    """Return live dashboard metrics, assigned schedule, and today's recent scans."""
    data = await pg_database.get_dashboard_stats(teacher_id=teacher_id)
    return {"success": True, **data}


@router.get("/analytics")
async def dashboard_analytics(
    teacher_id: Optional[int] = Query(None),
    days: int = Query(14, ge=1, le=90),
    class_id: Optional[int] = Query(None),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
):
    """Return Chart.js-ready attendance trend, status breakdown, and class rates."""
    data = await pg_database.get_attendance_analytics(
        teacher_id=teacher_id,
        days=days,
        class_id=class_id,
        date_from=date_from,
        date_to=date_to,
    )
    return {"success": True, **data}
