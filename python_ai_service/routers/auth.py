"""
routers/auth.py — Multi-Role PostgreSQL Authentication Router
=============================================================
Supports Teacher, Admin, Student, and Parent logins via PostgreSQL.
"""

from typing import Optional
from fastapi import APIRouter, Depends, Header, HTTPException

import pg_database
from core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from schemas.auth import AuthResponse, ChangePasswordRequest, LoginRequest, RegisterUserRequest, UserOut

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


async def get_current_user(authorization: Optional[str] = Header(None)) -> UserOut:
    """Dependency that validates Bearer token and returns current user (any role)."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token.")

    role = payload.get("role", "teacher")
    uid = int(payload["sub"])

    if role == "student":
        st = await pg_database.get_student_by_id(uid)
        if not st or st.get("status") != "Active":
            raise HTTPException(status_code=401, detail="Student account not found.")
        return UserOut(
            id=st["id"],
            name=st["name"],
            email=st.get("email") or st["enrollment"],
            role="student",
            department=st.get("class_name"),
            phone=st.get("phone"),
        )

    if role == "parent":
        pr = await pg_database.get_parent_by_id(uid)
        if not pr:
            raise HTTPException(status_code=401, detail="Parent account not found.")
        return UserOut(
            id=pr["id"],
            name=pr["name"],
            email=pr["email"],
            role="parent",
            phone=pr.get("phone"),
        )

    user = await pg_database.get_user_by_id(uid)
    if not user or user.get("status") != "Active":
        raise HTTPException(status_code=401, detail="User account inactive or not found.")
    return UserOut(
        id=user["id"],
        name=user["name"],
        email=user["email"],
        role=user["role"],
        department=user.get("department"),
        phone=user.get("phone"),
    )


@router.post("/login", response_model=AuthResponse)
async def login(body: LoginRequest):
    """
    Authenticate Teacher/Admin (users table), Student (email or enrollment),
    or Parent (parents table) against PostgreSQL.
    """
    ident = body.email.strip()

    # 1. Check Teacher / Admin
    user = await pg_database.get_teacher_by_email(ident.lower())
    if user and verify_password(body.password, user["password"]):
        token = create_access_token({
            "sub": user["id"],
            "email": user["email"],
            "role": user["role"],
            "name": user["name"],
        })
        return AuthResponse(
            success=True,
            token=token,
            user=UserOut(
                id=user["id"],
                name=user["name"],
                email=user["email"],
                role=user["role"],
                department=user.get("department"),
                phone=user.get("phone"),
            ),
        )

    # 2. Check Student (by email or enrollment number)
    student = await pg_database.get_student_by_email_or_enrollment(ident)
    if student:
        stored_pw = student.get("password")
        pw_ok = verify_password(body.password, stored_pw) if stored_pw else (body.password == "student123")
        if pw_ok:
            email_or_enr = student.get("email") or student["enrollment"]
            token = create_access_token({
                "sub": student["id"],
                "email": email_or_enr,
                "role": "student",
                "name": student["name"],
            })
            return AuthResponse(
                success=True,
                token=token,
                user=UserOut(
                    id=student["id"],
                    name=student["name"],
                    email=email_or_enr,
                    role="student",
                    department=student.get("class_name"),
                    phone=student.get("phone"),
                ),
            )

    # 3. Check Parent
    parent = await pg_database.get_parent_by_email(ident.lower())
    if parent:
        stored_pw = parent.get("password")
        pw_ok = verify_password(body.password, stored_pw) if stored_pw else (body.password == "parent123")
        if pw_ok:
            token = create_access_token({
                "sub": parent["id"],
                "email": parent["email"],
                "role": "parent",
                "name": parent["name"],
            })
            return AuthResponse(
                success=True,
                token=token,
                user=UserOut(
                    id=parent["id"],
                    name=parent["name"],
                    email=parent["email"],
                    role="parent",
                    phone=parent.get("phone"),
                ),
            )

    raise HTTPException(status_code=401, detail="Invalid credentials.")


@router.get("/me", response_model=UserOut)
async def me(current_user: UserOut = Depends(get_current_user)):
    """Return currently authenticated user profile."""
    return current_user


from pydantic import BaseModel as _PydanticBaseModel


class UpdateProfileRequest(_PydanticBaseModel):
    name: str
    phone: Optional[str] = None


@router.put("/me", response_model=UserOut)
async def update_me(
    body: UpdateProfileRequest,
    current_user: UserOut = Depends(get_current_user),
):
    """Allow the logged-in user (any role) to update their own name and phone."""
    clean_name = body.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Name cannot be empty.")
    clean_phone = body.phone.strip() if body.phone else None
    await pg_database.update_own_profile(current_user.role, current_user.id, clean_name, clean_phone)
    return UserOut(
        id=current_user.id,
        name=clean_name,
        email=current_user.email,
        role=current_user.role,
        department=current_user.department,
        phone=clean_phone,
    )


@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    current_user: UserOut = Depends(get_current_user),
):
    """Change password for the currently logged-in user (Teacher, Admin, Student, or Parent)."""
    if len(body.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters.")

    stored_hash = await pg_database.get_password_hash_for_account(current_user.role, current_user.id)
    if stored_hash:
        pw_ok = verify_password(body.current_password, stored_hash)
    else:
        default_pw = "student123" if current_user.role == "student" else ("parent123" if current_user.role == "parent" else "")
        pw_ok = bool(default_pw) and (body.current_password == default_pw)

    if not pw_ok:
        raise HTTPException(status_code=400, detail="Current password is incorrect.")

    new_hash = hash_password(body.new_password)
    await pg_database.update_account_password(current_user.role, current_user.id, new_hash)
    return {"success": True, "message": "Password updated successfully."}


@router.post("/register", response_model=AuthResponse, status_code=201)
async def register_user(body: RegisterUserRequest):
    """Create a new teacher/admin account in PostgreSQL."""
    email = body.email.strip().lower()
    existing = await pg_database.get_teacher_by_email(email)
    if existing:
        raise HTTPException(status_code=409, detail="Email is already registered.")
    if body.role not in ("admin", "teacher"):
        raise HTTPException(status_code=400, detail="Role must be 'admin' or 'teacher'.")

    pw_hash = hash_password(body.password)
    user_id = await pg_database.create_user(
        name=body.name.strip(),
        email=email,
        password_hash=pw_hash,
        role=body.role,
        department=body.department,
        phone=body.phone,
    )
    token = create_access_token({
        "sub": user_id,
        "email": email,
        "role": body.role,
        "name": body.name.strip(),
    })
    return AuthResponse(
        success=True,
        token=token,
        user=UserOut(
            id=user_id,
            name=body.name.strip(),
            email=email,
            role=body.role,
            department=body.department,
            phone=body.phone,
        ),
    )
