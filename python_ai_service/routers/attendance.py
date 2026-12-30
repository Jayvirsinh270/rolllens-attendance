"""
routers/attendance.py — Attendance, Reports, Detention & Class/Subject Router
===========================================================================
"""

from datetime import date
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

import pg_database
from schemas.attendance import LookupListResponse, TodayAttendanceResponse

router = APIRouter(prefix="/api", tags=["Attendance & Lookups"])


class CreateClassRequest(BaseModel):
    class_name: str
    section: Optional[str] = None
    semester: Optional[str] = None
    code: Optional[str] = None
    teacher_id: Optional[int] = None


class CreateSubjectRequest(BaseModel):
    subject_name: str
    subject_code: Optional[str] = None
    class_id: int
    teacher_id: Optional[int] = None


class ManualAttendanceRequest(BaseModel):
    student_id: int
    class_id: Optional[int] = None
    subject_id: Optional[int] = None
    teacher_id: Optional[int] = None
    attendance_date: Optional[date] = None
    status: str = "Present"
    remarks: Optional[str] = None


class BulkManualEntry(BaseModel):
    student_id: int
    status: str
    remarks: Optional[str] = None


class BulkManualAttendanceRequest(BaseModel):
    class_id: Optional[int] = None
    subject_id: Optional[int] = None
    teacher_id: Optional[int] = None
    attendance_date: Optional[date] = None
    entries: List[BulkManualEntry]


@router.get("/attendance/today/{class_id}", response_model=TodayAttendanceResponse)
async def get_today_attendance(class_id: int):
    """Fetch today's recorded attendance for a specific class."""
    records = await pg_database.get_today_attendance_for_class(class_id)
    return TodayAttendanceResponse(
        success=True,
        class_id=class_id,
        count=len(records),
        records=records,
    )


@router.get("/attendance/report")
async def get_attendance_report(
    class_id: Optional[int] = Query(None),
    subject_id: Optional[int] = Query(None),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    limit: int = Query(200, ge=1, le=1000),
):
    """Filterable attendance report for analytics and CSV export."""
    records = await pg_database.get_attendance_report(
        class_id=class_id,
        subject_id=subject_id,
        date_from=date_from,
        date_to=date_to,
        limit=limit,
    )
    return {"success": True, "count": len(records), "records": records}


@router.post("/attendance/manual")
async def mark_manual_attendance(body: ManualAttendanceRequest):
    """Manually mark or update a student's attendance status."""
    if body.status not in ("Present", "Absent", "Late", "Excused"):
        raise HTTPException(status_code=400, detail="Invalid attendance status.")
    target_date = body.attendance_date or date.today()
    await pg_database.mark_manual_attendance(
        student_id=body.student_id,
        class_id=body.class_id,
        subject_id=body.subject_id,
        teacher_id=body.teacher_id,
        attendance_date=target_date,
        status=body.status,
        remarks=body.remarks,
    )
    return {"success": True, "message": "Attendance updated."}


@router.get("/attendance/manual/sheet")
async def get_manual_sheet(
    class_id: Optional[int] = Query(None),
    subject_id: Optional[int] = Query(None),
    attendance_date: Optional[date] = Query(None),
):
    """Fetch class roster pre-filled with existing attendance status for the selected date & subject."""
    target_date = attendance_date or date.today()
    students = await pg_database.get_manual_attendance_sheet(
        class_id=class_id,
        subject_id=subject_id,
        attendance_date=target_date,
    )
    return {"success": True, "attendance_date": str(target_date), "count": len(students), "students": students}


@router.post("/attendance/manual/bulk")
async def mark_manual_attendance_bulk(body: BulkManualAttendanceRequest):
    """Mark multiple students in a single PostgreSQL transaction."""
    if not body.entries:
        raise HTTPException(status_code=400, detail="No attendance entries provided.")
    target_date = body.attendance_date or date.today()
    saved = await pg_database.bulk_mark_manual_attendance(
        entries=[e.model_dump() for e in body.entries],
        class_id=body.class_id,
        subject_id=body.subject_id,
        teacher_id=body.teacher_id,
        attendance_date=target_date,
    )
    return {"success": True, "saved_count": saved, "message": f"Saved attendance for {saved} student(s)."}


@router.get("/attendance/detention")
async def get_detention_list():
    """Return students with < 75% attendance from PostgreSQL detention_list view."""
    items = await pg_database.get_detention_list()
    return {"success": True, "count": len(items), "items": items}


@router.get("/classes", response_model=LookupListResponse)
async def list_classes(teacher_id: Optional[int] = Query(None)):
    """List classes (optionally scoped to a teacher)."""
    items = await pg_database.get_classes_list(teacher_id=teacher_id)
    return LookupListResponse(success=True, count=len(items), items=items)


@router.post("/classes", status_code=201)
async def create_class(body: CreateClassRequest):
    """Create a new class in PostgreSQL."""
    if not body.class_name.strip():
        raise HTTPException(status_code=400, detail="Class name is required.")
    new_id = await pg_database.create_class(
        class_name=body.class_name.strip(),
        section=body.section.strip() if body.section else None,
        semester=body.semester.strip() if body.semester else None,
        code=body.code.strip() if body.code else None,
        teacher_id=body.teacher_id,
    )
    return {"success": True, "id": new_id, "message": "Class created."}


@router.put("/classes/{class_id}")
async def update_class(class_id: int, body: CreateClassRequest):
    """Update an existing class."""
    if not body.class_name.strip():
        raise HTTPException(status_code=400, detail="Class name is required.")
    ok = await pg_database.update_class(
        class_id=class_id,
        class_name=body.class_name.strip(),
        section=body.section.strip() if body.section else None,
        semester=body.semester.strip() if body.semester else None,
        code=body.code.strip() if body.code else None,
        teacher_id=body.teacher_id,
    )
    if not ok:
        raise HTTPException(status_code=404, detail="Class not found.")
    return {"success": True, "message": "Class updated."}


@router.delete("/classes/{class_id}")
async def delete_class(class_id: int):
    """Delete a class by ID."""
    deleted = await pg_database.delete_class(class_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Class not found.")
    return {"success": True, "message": f"Class {class_id} deleted."}


@router.get("/subjects", response_model=LookupListResponse)
async def list_subjects(teacher_id: Optional[int] = Query(None)):
    """List subjects (optionally scoped to a teacher)."""
    items = await pg_database.get_subjects_list(teacher_id=teacher_id)
    return LookupListResponse(success=True, count=len(items), items=items)


@router.post("/subjects", status_code=201)
async def create_subject(body: CreateSubjectRequest):
    """Create a new subject in PostgreSQL."""
    if not body.subject_name.strip():
        raise HTTPException(status_code=400, detail="Subject name is required.")
    new_id = await pg_database.create_subject(
        subject_name=body.subject_name.strip(),
        subject_code=body.subject_code.strip() if body.subject_code else None,
        class_id=body.class_id,
        teacher_id=body.teacher_id,
    )
    return {"success": True, "id": new_id, "message": "Subject created."}


@router.put("/subjects/{subject_id}")
async def update_subject(subject_id: int, body: CreateSubjectRequest):
    """Update an existing subject."""
    if not body.subject_name.strip():
        raise HTTPException(status_code=400, detail="Subject name is required.")
    ok = await pg_database.update_subject(
        subject_id=subject_id,
        subject_name=body.subject_name.strip(),
        subject_code=body.subject_code.strip() if body.subject_code else None,
        class_id=body.class_id,
        teacher_id=body.teacher_id,
    )
    if not ok:
        raise HTTPException(status_code=404, detail="Subject not found.")
    return {"success": True, "message": "Subject updated."}


@router.delete("/subjects/{subject_id}")
async def delete_subject(subject_id: int):
    """Delete a subject by ID."""
    deleted = await pg_database.delete_subject(subject_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Subject not found.")
    return {"success": True, "message": f"Subject {subject_id} deleted."}
