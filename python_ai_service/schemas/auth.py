"""Pydantic schemas for authentication."""

from typing import Optional
from pydantic import BaseModel


class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterUserRequest(BaseModel):
    name: str
    email: str
    password: str
    role: str = "teacher"
    department: Optional[str] = None
    phone: Optional[str] = None


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    department: Optional[str] = None
    phone: Optional[str] = None


class AuthResponse(BaseModel):
    success: bool
    token: str
    user: UserOut


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str
