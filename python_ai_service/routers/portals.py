"""
routers/portals.py — Student Portal, Parent Portal & Leave Management Router
============================================================================
"""

from datetime import date, time
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

import pg_database
from core.security import hash_password
from routers.auth import get_current_user
from schemas.auth import UserOut

router = APIRouter(prefix="/api", tags=["Student & Parent Portals"])


class LeaveSubmitRequest(BaseModel):
    from_date: date
    to_date: date
    reason: str


class ParentLeaveSubmitRequest(BaseModel):
    student_id: int
    from_date: date
    to_date: date
    reason: str


class LeaveStatusRequest(BaseModel):
    status: str  # Approved | Rejected
    admin_remarks: Optional[str] = None


class TimetableCreateRequest(BaseModel):
    class_id: int
    subject_id: int
    teacher_id: Optional[int] = None
    day_of_week: str
    start_time: time
    end_time: time
    room: Optional[str] = None


class RemarkCreateRequest(BaseModel):
    student_id: int
    remark_text: str
    remark_type: str = "general"


class RemarkUpdateRequest(BaseModel):
    remark_text: str
    remark_type: str = "general"


class NotificationSendRequest(BaseModel):
    title: str
    message: str
    category: str = "general"
    student_id: Optional[int] = None
    class_id: Optional[int] = None
    all_classes: bool = False


class UserUpdateRequest(BaseModel):
    name: str
    role: str = "teacher"
    department: Optional[str] = None
    phone: Optional[str] = None
    status: str = "Active"
    password: Optional[str] = None


class DepartmentCreateRequest(BaseModel):
    name: str
    code: Optional[str] = None


class ParentCreateRequest(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    password: str = "parent123"


class ParentLinkRequest(BaseModel):
    parent_id: int
    student_id: int
    relation: str = "Parent"


@router.get("/student/portal")
async def student_portal(current_user: UserOut = Depends(get_current_user)):
    """Return full attendance dashboard, subject breakdown, leaves, and notifications for the logged-in student."""
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Student account required.")
    data = await pg_database.get_student_portal_data(current_user.id)
    if not data:
        raise HTTPException(status_code=404, detail="Student profile not found.")
    return {"success": True, **data}


@router.get("/students/{student_id}/summary")
async def teacher_student_summary(
    student_id: int,
    current_user: UserOut = Depends(get_current_user),
):
    """Return full attendance & remark summary for a student (Teacher/Admin quick-view)."""
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    data = await pg_database.get_student_portal_data(student_id)
    if not data:
        raise HTTPException(status_code=404, detail="Student not found.")
    return {"success": True, **data}


@router.post("/student/leaves", status_code=201)
async def submit_leave(
    body: LeaveSubmitRequest,
    current_user: UserOut = Depends(get_current_user),
):
    """Submit a leave application for the logged-in student."""
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Student account required.")
    if body.to_date < body.from_date:
        raise HTTPException(status_code=400, detail="End date cannot be before start date.")
    if not body.reason.strip():
        raise HTTPException(status_code=400, detail="Reason is required.")
    leave_id = await pg_database.submit_leave_application(
        student_id=current_user.id,
        from_date=body.from_date,
        to_date=body.to_date,
        reason=body.reason.strip(),
    )
    return {"success": True, "id": leave_id, "message": "Leave application submitted."}


@router.get("/parent/portal")
async def parent_portal(current_user: UserOut = Depends(get_current_user)):
    """Return linked children, attendance summaries, and notifications for the logged-in parent."""
    if current_user.role != "parent":
        raise HTTPException(status_code=403, detail="Parent account required.")
    data = await pg_database.get_parent_portal_data(current_user.id)
    if not data:
        raise HTTPException(status_code=404, detail="Parent profile not found.")
    return {"success": True, **data}


@router.get("/parent/calendar")
async def parent_calendar(
    student_id: int = Query(...),
    year: int = Query(...),
    month: int = Query(..., ge=1, le=12),
    current_user: UserOut = Depends(get_current_user),
):
    """Return monthly attendance calendar grid for a parent's linked child."""
    if current_user.role != "parent":
        raise HTTPException(status_code=403, detail="Parent account required.")
    if not await pg_database.verify_parent_owns_student(current_user.id, student_id):
        raise HTTPException(status_code=403, detail="Not authorized for this student.")
    cal = await pg_database.get_monthly_attendance_calendar(student_id, year, month)
    return {"success": True, **cal}


@router.get("/parent/calendar/day")
async def parent_calendar_day(
    student_id: int = Query(...),
    target_date: date = Query(...),
    current_user: UserOut = Depends(get_current_user),
):
    """Return subject-level attendance details for a clicked calendar date."""
    if current_user.role != "parent":
        raise HTTPException(status_code=403, detail="Parent account required.")
    if not await pg_database.verify_parent_owns_student(current_user.id, student_id):
        raise HTTPException(status_code=403, detail="Not authorized for this student.")
    records = await pg_database.get_day_attendance_details(student_id, target_date)
    return {"success": True, "date": str(target_date), "records": records}


@router.get("/parent/leaves")
async def list_parent_leaves(current_user: UserOut = Depends(get_current_user)):
    """Return leave applications submitted for the logged-in parent's linked child(ren)."""
    if current_user.role != "parent":
        raise HTTPException(status_code=403, detail="Parent account required.")
    items = await pg_database.get_parent_leaves(current_user.id)
    return {"success": True, "count": len(items), "items": items}


@router.post("/parent/leaves", status_code=201)
async def submit_parent_leave(
    body: ParentLeaveSubmitRequest,
    current_user: UserOut = Depends(get_current_user),
):
    """Allow a parent to submit a leave application for their linked child."""
    if current_user.role != "parent":
        raise HTTPException(status_code=403, detail="Parent account required.")
    if not await pg_database.verify_parent_owns_student(current_user.id, body.student_id):
        raise HTTPException(status_code=403, detail="Not authorized for this student.")
    if body.to_date < body.from_date:
        raise HTTPException(status_code=400, detail="End date cannot be before start date.")
    if not body.reason.strip():
        raise HTTPException(status_code=400, detail="Reason is required.")
    leave_id = await pg_database.submit_leave_application(
        student_id=body.student_id,
        from_date=body.from_date,
        to_date=body.to_date,
        reason=f"[Parent Request] {body.reason.strip()}",
    )
    return {"success": True, "id": leave_id, "message": "Leave application submitted for child."}


@router.post("/parent/notifications/read-all")
async def parent_mark_all_read(current_user: UserOut = Depends(get_current_user)):
    if current_user.role != "parent":
        raise HTTPException(status_code=403, detail="Parent account required.")
    count = await pg_database.mark_all_parent_notifications_read(current_user.id)
    return {"success": True, "marked_count": count}


@router.get("/teacher/leaves")
async def list_teacher_leaves(
    teacher_id: Optional[int] = Query(None),
    current_user: UserOut = Depends(get_current_user),
):
    """List student leave applications for teacher/admin review."""
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    tid = teacher_id if teacher_id is not None else (current_user.id if current_user.role == "teacher" else None)
    items = await pg_database.get_leave_applications(teacher_id=tid)
    return {"success": True, "count": len(items), "items": items}


@router.post("/teacher/leaves/{leave_id}/status")
async def review_leave(
    leave_id: int,
    body: LeaveStatusRequest,
    current_user: UserOut = Depends(get_current_user),
):
    """Approve or reject a student leave application."""
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    if body.status not in ("Approved", "Rejected"):
        raise HTTPException(status_code=400, detail="Status must be 'Approved' or 'Rejected'.")
    ok = await pg_database.update_leave_status(leave_id, body.status, body.admin_remarks)
    if not ok:
        raise HTTPException(status_code=404, detail="Leave application not found.")
    return {"success": True, "message": f"Leave {body.status.lower()}."}


# ── Timetable ────────────────────────────────────────────────────────────────
@router.get("/timetable")
async def list_timetable(
    class_id: Optional[int] = Query(None),
    teacher_id: Optional[int] = Query(None),
):
    items = await pg_database.get_timetable(class_id=class_id, teacher_id=teacher_id)
    return {"success": True, "count": len(items), "items": items}


@router.post("/timetable", status_code=201)
async def add_timetable(
    body: TimetableCreateRequest,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    valid_days = {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"}
    if body.day_of_week not in valid_days:
        raise HTTPException(status_code=400, detail="Invalid day_of_week.")
    if body.end_time <= body.start_time:
        raise HTTPException(status_code=400, detail="End time must be after start time.")
    conflict = await pg_database.check_timetable_conflict(
        day_of_week=body.day_of_week,
        start_time_val=body.start_time,
        end_time_val=body.end_time,
        class_id=body.class_id,
        room=body.room,
    )
    if conflict:
        raise HTTPException(status_code=409, detail=conflict)
    tid = body.teacher_id or current_user.id
    new_id = await pg_database.create_timetable_entry(
        class_id=body.class_id,
        subject_id=body.subject_id,
        teacher_id=tid,
        day_of_week=body.day_of_week,
        start_time_val=body.start_time,
        end_time_val=body.end_time,
        room=body.room,
    )
    return {"success": True, "id": new_id, "message": "Timetable slot added."}


@router.put("/timetable/{entry_id}")
async def edit_timetable(
    entry_id: int,
    body: TimetableCreateRequest,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    valid_days = {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"}
    if body.day_of_week not in valid_days:
        raise HTTPException(status_code=400, detail="Invalid day_of_week.")
    if body.end_time <= body.start_time:
        raise HTTPException(status_code=400, detail="End time must be after start time.")
    conflict = await pg_database.check_timetable_conflict(
        day_of_week=body.day_of_week,
        start_time_val=body.start_time,
        end_time_val=body.end_time,
        class_id=body.class_id,
        room=body.room,
        exclude_id=entry_id,
    )
    if conflict:
        raise HTTPException(status_code=409, detail=conflict)
    ok = await pg_database.update_timetable_entry(
        entry_id=entry_id,
        class_id=body.class_id,
        subject_id=body.subject_id,
        teacher_id=body.teacher_id,
        day_of_week=body.day_of_week,
        start_time_val=body.start_time,
        end_time_val=body.end_time,
        room=body.room,
    )
    if not ok:
        raise HTTPException(status_code=404, detail="Timetable slot not found.")
    return {"success": True, "message": "Timetable slot updated."}


@router.delete("/timetable/{entry_id}")
async def remove_timetable(
    entry_id: int,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    ok = await pg_database.delete_timetable_entry(entry_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Timetable slot not found.")
    return {"success": True, "message": "Timetable slot deleted."}


# ── Remarks ──────────────────────────────────────────────────────────────────
@router.get("/remarks")
async def list_remarks(student_id: Optional[int] = Query(None)):
    items = await pg_database.get_remarks(student_id=student_id)
    return {"success": True, "count": len(items), "items": items}


@router.post("/remarks", status_code=201)
async def add_remark(
    body: RemarkCreateRequest,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    if not body.remark_text.strip():
        raise HTTPException(status_code=400, detail="Remark text is required.")
    new_id = await pg_database.create_remark(
        student_id=body.student_id,
        teacher_id=current_user.id,
        remark_text=body.remark_text.strip(),
        remark_type=body.remark_type,
    )
    return {"success": True, "id": new_id, "message": "Remark added."}


@router.put("/remarks/{remark_id}")
async def edit_remark(
    remark_id: int,
    body: RemarkUpdateRequest,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    if not body.remark_text.strip():
        raise HTTPException(status_code=400, detail="Remark text is required.")
    ok = await pg_database.update_remark(remark_id, body.remark_text.strip(), body.remark_type)
    if not ok:
        raise HTTPException(status_code=404, detail="Remark not found.")
    return {"success": True, "message": "Remark updated."}


@router.delete("/remarks/{remark_id}")
async def remove_remark(remark_id: int, current_user: UserOut = Depends(get_current_user)):
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    ok = await pg_database.delete_remark(remark_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Remark not found.")
    return {"success": True, "message": "Remark deleted."}


# ── Notifications ────────────────────────────────────────────────────────────
@router.get("/notifications/sent")
async def list_sent_notifications(current_user: UserOut = Depends(get_current_user)):
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    items = await pg_database.get_sent_notifications()
    return {"success": True, "count": len(items), "items": items}


@router.post("/notifications", status_code=201)
async def create_notification(
    body: NotificationSendRequest,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher or Admin access required.")
    if body.all_classes and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admins can broadcast campus-wide.")
    if not body.student_id and not body.class_id and not body.all_classes:
        raise HTTPException(status_code=400, detail="Specify student_id, class_id, or all_classes.")
    sent = await pg_database.send_notification(
        title=body.title.strip(),
        message=body.message.strip(),
        category=body.category,
        student_id=body.student_id,
        class_id=body.class_id,
        all_classes=body.all_classes,
    )
    return {"success": True, "sent_count": sent, "message": f"Notification sent to {sent} recipient(s)."}


@router.post("/notifications/{notif_id}/read")
async def read_notification(notif_id: int):
    await pg_database.mark_notification_read(notif_id)
    return {"success": True}


# ── Admin: Users & Departments ───────────────────────────────────────────────
@router.get("/users")
async def get_users(current_user: UserOut = Depends(get_current_user)):
    if current_user.role not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Access denied.")
    items = await pg_database.list_users()
    return {"success": True, "count": len(items), "items": items}


@router.put("/users/{user_id}")
async def edit_user(
    user_id: int,
    body: UserUpdateRequest,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    if body.role not in ("admin", "teacher"):
        raise HTTPException(status_code=400, detail="Role must be 'admin' or 'teacher'.")
    if body.status not in ("Active", "Inactive"):
        raise HTTPException(status_code=400, detail="Status must be 'Active' or 'Inactive'.")
    pw_hash = hash_password(body.password) if body.password and body.password.strip() else None
    if body.password and body.password.strip() and len(body.password.strip()) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    ok = await pg_database.update_user(
        user_id=user_id,
        name=body.name.strip(),
        role=body.role,
        department=body.department.strip() if body.department else None,
        phone=body.phone.strip() if body.phone else None,
        status=body.status,
        password_hash=pw_hash,
    )
    if not ok:
        raise HTTPException(status_code=404, detail="User not found.")
    return {"success": True, "message": "User updated."}


@router.delete("/users/{user_id}")
async def remove_user(user_id: int, current_user: UserOut = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own active account.")
    ok = await pg_database.delete_user(user_id)
    if not ok:
        raise HTTPException(status_code=404, detail="User not found.")
    return {"success": True, "message": "User deleted."}


@router.get("/departments")
async def get_departments():
    items = await pg_database.list_departments()
    return {"success": True, "count": len(items), "items": items}


@router.post("/departments", status_code=201)
async def add_department(
    body: DepartmentCreateRequest,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    new_id = await pg_database.create_department(body.name.strip(), body.code)
    return {"success": True, "id": new_id, "message": "Department created."}


@router.delete("/departments/{dept_id}")
async def remove_department(dept_id: int, current_user: UserOut = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    ok = await pg_database.delete_department(dept_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Department not found.")
    return {"success": True, "message": "Department deleted."}


# ── Admin: Parents & Student Linking ─────────────────────────────────────────
@router.get("/admin/parents")
async def admin_list_parents(current_user: UserOut = Depends(get_current_user)):
    if current_user.role not in ("admin", "teacher"):
        raise HTTPException(status_code=403, detail="Access denied.")
    items = await pg_database.list_parents()
    return {"success": True, "count": len(items), "items": items}


@router.post("/admin/parents", status_code=201)
async def admin_create_parent(
    body: ParentCreateRequest,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    existing = await pg_database.get_parent_by_email(body.email)
    if existing:
        raise HTTPException(status_code=409, detail="Parent email already registered.")
    new_id = await pg_database.create_parent(
        name=body.name.strip(),
        email=body.email.strip().lower(),
        phone=body.phone.strip() if body.phone else None,
        password_hash=hash_password(body.password),
    )
    return {"success": True, "id": new_id, "message": "Parent account created."}


@router.post("/admin/parents/link")
async def admin_link_parent(
    body: ParentLinkRequest,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    await pg_database.link_parent_student(body.parent_id, body.student_id, body.relation)
    return {"success": True, "message": "Parent linked to student."}


@router.delete("/admin/parents/{parent_id}/students/{student_id}")
async def admin_unlink_parent_student(
    parent_id: int,
    student_id: int,
    current_user: UserOut = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    ok = await pg_database.unlink_parent_student(parent_id, student_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Link not found.")
    return {"success": True, "message": "Student unlinked from parent."}


@router.delete("/admin/parents/{parent_id}")
async def admin_delete_parent(parent_id: int, current_user: UserOut = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    ok = await pg_database.delete_parent(parent_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Parent not found.")
    return {"success": True, "message": "Parent deleted."}
