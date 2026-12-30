"""
core/config.py — FastAPI Service Configuration & Path Wiring
============================================================
Centralizes environment settings and wires the shared standalone modules
(multi_face_engine, camera_adapters, pg_database) without duplicating them.
"""

import os
import sys
from pathlib import Path

# Directories
SERVICE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = SERVICE_DIR.parent
LEGACY_SYSTEM_DIR = PROJECT_ROOT / "student_face_system"
DATABASE_DIR = LEGACY_SYSTEM_DIR / "database"
MODELS_DIR = LEGACY_SYSTEM_DIR / "models"
UPLOAD_DIR = LEGACY_SYSTEM_DIR / "uploads"

# Ensure shared standalone modules are importable without code duplication
for path in (str(LEGACY_SYSTEM_DIR), str(DATABASE_DIR)):
    if path not in sys.path:
        sys.path.insert(0, path)

# Ensure upload dir exists
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Server Settings
HOST = os.environ.get("FASTAPI_HOST", "0.0.0.0")
PORT = int(os.environ.get("FASTAPI_PORT", "8000"))

# CORS Origins (PHP Apache on port 80, local dev, phone USB/Wi-Fi)
CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "*").split(",")

# Recognition Settings
DEFAULT_COSINE_THRESHOLD = float(os.environ.get("COSINE_THRESHOLD", "0.365"))
ALLOWED_IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}
MAX_UPLOAD_MB = 16
