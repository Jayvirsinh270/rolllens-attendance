"""
schemas/face.py — Pydantic Models for Classroom Multi-Face Recognition
======================================================================
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class ClassroomScanRequest(BaseModel):
    """JSON body for POST /api/classroom_face_scan."""
    image: str = Field(..., description="Base64-encoded image or data URL from phone/camera")
    class_id: Optional[int] = Field(None, description="Restrict matching to this class ID for ~99% accuracy")
    subject_id: Optional[int] = Field(None, description="Subject ID for attendance record")
    teacher_id: Optional[int] = Field(None, description="Teacher ID recording the scan")
    save_attendance: bool = Field(True, description="Whether to persist attendance in PostgreSQL")
    threshold: Optional[float] = Field(None, ge=0.1, le=0.95, description="Optional cosine threshold override")


class RecognizedStudentItem(BaseModel):
    student_id: Optional[int] = None
    name: Optional[str] = None
    enrollment: Optional[str] = None
    similarity: float
    confidence_pct: float
    box: List[int]


class ClassroomScanResponse(BaseModel):
    success: bool
    detected_count: int = 0
    recognized_count: int = 0
    recognized_students: List[RecognizedStudentItem] = []
    unrecognized_count: int = 0
    annotated_image: str = ""
    attendance_marked: Optional[Dict[str, Any]] = None
    message: str


class RTSPScanRequest(BaseModel):
    """JSON body for POST /api/classroom_face_scan/rtsp (CCTV camera)."""
    rtsp_url: str = Field(..., description="RTSP stream URL, e.g. rtsp://user:pass@ip:554/stream1")
    class_id: Optional[int] = None
    subject_id: Optional[int] = None
    teacher_id: Optional[int] = None
    save_attendance: bool = True
    threshold: Optional[float] = Field(None, ge=0.1, le=0.95)
