"""
routers/classroom_scan.py — Multi-Face Classroom Attendance Router
==================================================================
Supports:
  - Phone/browser base64 snapshots (POST /api/classroom_face_scan)
  - Direct image file uploads       (POST /api/classroom_face_scan/upload)
  - Institutional CCTV RTSP streams (POST /api/classroom_face_scan/rtsp)

All three share the same async pipeline:
  1. Fetch class-scoped student embeddings from PostgreSQL (asyncpg)
  2. Run MultiFaceEngine in a worker thread (asyncio.to_thread)
  3. Atomically record attendance in PostgreSQL
"""

import asyncio
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

import pg_database
from multi_face_engine import get_multi_face_engine
from camera_adapters import RTSPStreamAdapter
from schemas.face import ClassroomScanRequest, ClassroomScanResponse, RTSPScanRequest

router = APIRouter(prefix="/api", tags=["Classroom Face Scan"])


async def _process_classroom_image(
    image_input,
    class_id: Optional[int],
    subject_id: Optional[int],
    teacher_id: Optional[int],
    save_attendance: bool,
    threshold: Optional[float] = None,
) -> ClassroomScanResponse:
    """Shared pipeline for base64, file upload, and RTSP camera frames."""
    # 1. Fetch enrolled student embeddings (scoped to class_id for ~99% accuracy)
    candidate_gallery = await pg_database.get_class_student_embeddings(class_id=class_id)
    if not candidate_gallery and class_id is not None:
        # Fallback to all active students if class has no enrolled faces yet
        candidate_gallery = await pg_database.get_class_student_embeddings(class_id=None)

    if not candidate_gallery:
        return ClassroomScanResponse(
            success=False,
            message="No students with face biometrics found. Please register students first.",
        )

    # 2. Run CPU-bound OpenCV multi-face recognition off the event loop
    engine = get_multi_face_engine()
    results = await asyncio.to_thread(
        engine.match_classroom_faces,
        image_input,
        candidate_gallery,
        threshold,
    )

    # 3. Persist attendance in PostgreSQL if requested
    marked_info = None
    if save_attendance and results.get("recognized_students"):
        marked_info = await pg_database.record_bulk_face_attendance(
            recognized_students=results["recognized_students"],
            class_id=class_id,
            subject_id=subject_id,
            teacher_id=teacher_id,
        )

    return ClassroomScanResponse(
        success=True,
        detected_count=results["detected_count"],
        recognized_count=results["recognized_count"],
        recognized_students=results["recognized_students"],
        unrecognized_count=results["unrecognized_count"],
        annotated_image=results["annotated_image_b64"],
        attendance_marked=marked_info,
        message=results["message"],
    )


@router.post("/classroom_face_scan", response_model=ClassroomScanResponse)
async def classroom_face_scan(payload: ClassroomScanRequest):
    """
    Mass / Classroom Multi-Face Attendance API (JSON base64).
    Drop-in replacement for the legacy Flask endpoint used by classroom_scan.php.
    """
    if not payload.image:
        raise HTTPException(status_code=400, detail="No classroom image provided.")

    return await _process_classroom_image(
        image_input=payload.image,
        class_id=payload.class_id,
        subject_id=payload.subject_id,
        teacher_id=payload.teacher_id,
        save_attendance=payload.save_attendance,
        threshold=payload.threshold,
    )


@router.post("/classroom_face_scan/upload", response_model=ClassroomScanResponse)
async def classroom_face_scan_upload(
    image_file: UploadFile = File(...),
    class_id: Optional[int] = Form(None),
    subject_id: Optional[int] = Form(None),
    teacher_id: Optional[int] = Form(None),
    save_attendance: bool = Form(True),
    threshold: Optional[float] = Form(None),
):
    """Mass / Classroom Multi-Face Attendance API (multipart file upload)."""
    image_bytes = await image_file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")

    return await _process_classroom_image(
        image_input=image_bytes,
        class_id=class_id,
        subject_id=subject_id,
        teacher_id=teacher_id,
        save_attendance=save_attendance,
        threshold=threshold,
    )


@router.post("/classroom_face_scan/rtsp", response_model=ClassroomScanResponse)
async def classroom_face_scan_rtsp(payload: RTSPScanRequest):
    """
    Captures a single high-res frame from an institutional CCTV RTSP stream
    and runs the same multi-face attendance pipeline.
    """
    def _grab_rtsp_frame(url: str):
        adapter = RTSPStreamAdapter(url)
        try:
            if not adapter.is_opened():
                return None
            ok, frame = adapter.read_frame()
            return frame if ok else None
        finally:
            adapter.release()

    frame_bgr = await asyncio.to_thread(_grab_rtsp_frame, payload.rtsp_url)
    if frame_bgr is None:
        raise HTTPException(
            status_code=502,
            detail="Could not read frame from RTSP stream. Check camera URL and network.",
        )

    return await _process_classroom_image(
        image_input=frame_bgr,
        class_id=payload.class_id,
        subject_id=payload.subject_id,
        teacher_id=payload.teacher_id,
        save_attendance=payload.save_attendance,
        threshold=payload.threshold,
    )
