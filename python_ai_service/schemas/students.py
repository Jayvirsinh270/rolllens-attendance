"""
schemas/students.py — Pydantic Models for Student Management
============================================================
"""

from typing import Optional, List
from pydantic import BaseModel


class StudentOut(BaseModel):
    id: int
    name: str
    enrollment: str
    email: Optional[str] = None
    phone: Optional[str] = None
    class_id: Optional[int] = None
    class_name: Optional[str] = None
    section: Optional[str] = None
    image_path: Optional[str] = None
    face_scan_status: Optional[str] = None
    last_scan_date: Optional[str] = None
    last_scan_time: Optional[str] = None


class StudentListResponse(BaseModel):
    success: bool
    count: int
    students: List[StudentOut]


class StudentRegisterResponse(BaseModel):
    success: bool
    student_id: Optional[int] = None
    name: Optional[str] = None
    enrollment: Optional[str] = None
    embedding_dims: Optional[int] = None
    message: str
