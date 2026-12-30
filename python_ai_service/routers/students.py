"""
routers/students.py — Student Registration & Biometric Enrollment Router
========================================================================
"""

import asyncio
import uuid
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile

import pg_database
from core.config import ALLOWED_IMAGE_EXTENSIONS, UPLOAD_DIR
from core.security import hash_password
from multi_face_engine import get_multi_face_engine
from schemas.students import StudentListResponse, StudentOut, StudentRegisterResponse

router = APIRouter(prefix="/api/students", tags=["Students"])


@router.get("", response_model=StudentListResponse)
async def list_students(
    class_id: Optional[int] = Query(None),
    include_all: bool = Query(True),
):
    """List active students (optionally filtered by class_id)."""
    if include_all:
        rows = await pg_database.get_all_students(class_id=class_id)
    else:
        rows = await pg_database.get_class_student_embeddings(class_id=class_id)
    students = [
        StudentOut(
            id=r["id"],
            name=r["name"],
            enrollment=r["enrollment"],
            email=r.get("email"),
            phone=r.get("phone"),
            class_id=r.get("class_id"),
            class_name=r.get("class_name"),
            section=r.get("section"),
            image_path=r.get("image_path"),
            face_scan_status=r.get("face_scan_status"),
            last_scan_date=r.get("last_scan_date"),
            last_scan_time=r.get("last_scan_time"),
        )
        for r in rows
    ]
    return StudentListResponse(success=True, count=len(students), students=students)


@router.post("/register", response_model=StudentRegisterResponse, status_code=201)
async def register_student(
    name: str = Form(...),
    enrollment: str = Form(...),
    class_id: int = Form(...),
    email: Optional[str] = Form(None),
    phone: Optional[str] = Form(None),
    password: Optional[str] = Form(None),
    image: UploadFile = File(...),
):
    """
    Register a new student and extract their 128-d face embedding into PostgreSQL.
    Validates that exactly ONE clear face is present in the uploaded photo.
    """
    clean_name = name.strip()
    clean_enrollment = enrollment.strip().upper()
    if not clean_name or not clean_enrollment:
        raise HTTPException(status_code=400, detail="Name and enrollment number are required.")

    existing = await pg_database.get_student_by_enrollment(clean_enrollment)
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Enrollment '{clean_enrollment}' is already registered ({existing['name']}).",
        )

    filename = image.filename or ""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Invalid image format. Allowed: png, jpg, jpeg, webp.",
        )

    unique_name = f"{clean_enrollment}_{uuid.uuid4().hex[:8]}.{ext}"
    saved_path = UPLOAD_DIR / unique_name
    image_bytes = await image.read()
    saved_path.write_bytes(image_bytes)

    try:
        engine = get_multi_face_engine()
        embedding_arr = await asyncio.to_thread(engine.compute_single_face_encoding, image_bytes)
        embedding_list = embedding_arr.tolist()
    except ValueError as exc:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Face processing failed: {exc}")

    raw_pw = password.strip() if password and password.strip() else "student123"
    pw_hash = hash_password(raw_pw)

    student_id = await pg_database.register_student(
        name=clean_name,
        enrollment=clean_enrollment,
        class_id=class_id,
        profile_photo=unique_name,
        face_embedding=embedding_list,
        email=email.strip() if email else None,
        phone=phone.strip() if phone else None,
        password=pw_hash,
    )

    return StudentRegisterResponse(
        success=True,
        student_id=student_id,
        name=clean_name,
        enrollment=clean_enrollment,
        embedding_dims=len(embedding_list),
        message="Student registered and 128-d face embedding stored in PostgreSQL.",
    )


from pydantic import BaseModel


class StudentUpdateRequest(BaseModel):
    name: str
    enrollment: str
    class_id: Optional[int] = None
    email: Optional[str] = None
    phone: Optional[str] = None


@router.put("/{student_id}")
async def update_student(student_id: int, body: StudentUpdateRequest):
    """Update student metadata without losing attendance history."""
    clean_name = body.name.strip()
    clean_enr = body.enrollment.strip().upper()
    if not clean_name or not clean_enr:
        raise HTTPException(status_code=400, detail="Name and enrollment number are required.")
    existing = await pg_database.get_student_by_enrollment(clean_enr)
    if existing and existing["id"] != student_id:
        raise HTTPException(status_code=409, detail=f"Enrollment '{clean_enr}' is already used by {existing['name']}.")
    ok = await pg_database.update_student(
        student_id=student_id,
        name=clean_name,
        enrollment=clean_enr,
        class_id=body.class_id,
        email=body.email.strip() if body.email else None,
        phone=body.phone.strip() if body.phone else None,
    )
    if not ok:
        raise HTTPException(status_code=404, detail="Student not found.")
    return {"success": True, "message": "Student updated."}


@router.post("/{student_id}/face")
async def enroll_student_face(student_id: int, image: UploadFile = File(...)):
    """Upload or re-enroll a student's front-facing photo & 128-d SFace embedding."""
    student = await pg_database.get_student_by_id(student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    filename = image.filename or ""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Invalid image format. Allowed: png, jpg, jpeg, webp.")

    unique_name = f"{student['enrollment']}_{uuid.uuid4().hex[:8]}.{ext}"
    saved_path = UPLOAD_DIR / unique_name
    image_bytes = await image.read()
    saved_path.write_bytes(image_bytes)

    try:
        engine = get_multi_face_engine()
        embedding_arr = await asyncio.to_thread(engine.compute_single_face_encoding, image_bytes)
        embedding_list = embedding_arr.tolist()
    except ValueError as exc:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Face processing failed: {exc}")

    await pg_database.save_student_face_embedding(student_id, embedding_list)
    async with pg_database.db() as conn:
        await conn.execute(
            "UPDATE students SET image_path = $1, profile_photo = $1, face_scan_status = 'SCANNED', updated_at = NOW() WHERE id = $2",
            unique_name, student_id,
        )
    return {
        "success": True,
        "student_id": student_id,
        "image_path": unique_name,
        "embedding_dims": len(embedding_list),
        "message": "Face biometric enrolled successfully.",
    }


@router.delete("/{student_id}")
async def delete_student(student_id: int):
    """Delete a student by ID."""
    async with pg_database.db() as conn:
        result = await conn.execute("DELETE FROM students WHERE id = $1", student_id)
    if result == "DELETE 0":
        raise HTTPException(status_code=404, detail="Student not found.")
    return {"success": True, "message": f"Student {student_id} deleted."}
