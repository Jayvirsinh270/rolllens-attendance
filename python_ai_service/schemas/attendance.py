"""
schemas/attendance.py — Pydantic Models for Attendance & Class Lookups
====================================================================
"""

from typing import Optional, List, Any, Dict
from pydantic import BaseModel


class TodayAttendanceResponse(BaseModel):
    success: bool
    class_id: int
    count: int
    records: List[Dict[str, Any]]


class LookupListResponse(BaseModel):
    success: bool
    count: int
    items: List[Dict[str, Any]]
