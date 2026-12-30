import cv2
import numpy as np
import base64
import os
import urllib.request
import threading
from PIL import Image

# Directory and Model paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODELS_DIR, exist_ok=True)

YUNET_MODEL_PATH = os.path.join(MODELS_DIR, "face_detection_yunet_2023mar.onnx")
SFACE_MODEL_PATH = os.path.join(MODELS_DIR, "face_recognition_sface_2021dec.onnx")

YUNET_DOWNLOAD_URL = "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx"
SFACE_DOWNLOAD_URL = "https://github.com/opencv/opencv_zoo/raw/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx"

# Cosine similarity threshold for SFace (official OpenCV Zoo recommendation is 0.363)
# Set to 0.365 for high accuracy while preventing false positives
COSINE_MATCH_THRESHOLD = 0.365

# Optional Haar Cascade Fallback Detectors (if supported by cv2 build)
face_cascade_alt2 = None
face_cascade_default = None
if hasattr(cv2, 'CascadeClassifier') and hasattr(cv2, 'data') and hasattr(cv2.data, 'haarcascades'):
    try:
        face_cascade_alt2 = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_alt2.xml")
        face_cascade_default = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    except Exception:
        pass

# Thread-local storage to prevent race conditions during concurrent inference
_thread_local = threading.local()


class FaceRecognitionError(Exception):
    """Base exception for face recognition pipeline errors."""
    pass


class NoFaceDetectedError(FaceRecognitionError):
    """Raised when no face is found in an image."""
    pass


class MultipleFacesDetectedError(FaceRecognitionError):
    """Raised when more than one face is found during registration."""
    pass


def _ensure_models_exist():
    """Ensures YuNet and SFace model files are present, downloading them if necessary."""
    def _download(url, target_path):
        if not os.path.exists(target_path) or os.path.getsize(target_path) < 10000:
            print(f"[FaceRecognition] Downloading neural network model: {os.path.basename(target_path)}...")
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=30) as resp, open(target_path, "wb") as f:
                f.write(resp.read())
            print(f"[FaceRecognition] Downloaded {os.path.basename(target_path)} successfully.")

    try:
        _download(YUNET_DOWNLOAD_URL, YUNET_MODEL_PATH)
        _download(SFACE_DOWNLOAD_URL, SFACE_MODEL_PATH)
    except Exception as e:
        print(f"[FaceRecognition] Warning: Model auto-download failed ({e}). Checking local files...")


def get_detector(input_size=(320, 320)):
    """Initializes or returns thread-local YuNet Face Detector for full thread-safety."""
    if not hasattr(_thread_local, "yunet_detector") or _thread_local.yunet_detector is None:
        _ensure_models_exist()
        if os.path.exists(YUNET_MODEL_PATH):
            try:
                _thread_local.yunet_detector = cv2.FaceDetectorYN_create(
                    YUNET_MODEL_PATH,
                    "",
                    input_size,
                    score_threshold=0.6,
                    nms_threshold=0.3,
                    top_k=5000
                )
            except Exception as ex:
                print(f"[FaceRecognition] YuNet init error: {ex}")
                _thread_local.yunet_detector = None
    return getattr(_thread_local, "yunet_detector", None)


def get_recognizer():
    """Initializes or returns thread-local SFace Face Recognizer for full thread-safety."""
    if not hasattr(_thread_local, "sface_recognizer") or _thread_local.sface_recognizer is None:
        _ensure_models_exist()
        if os.path.exists(SFACE_MODEL_PATH):
            try:
                _thread_local.sface_recognizer = cv2.FaceRecognizerSF_create(SFACE_MODEL_PATH, "")
            except Exception as ex:
                print(f"[FaceRecognition] SFace init error: {ex}")
                _thread_local.sface_recognizer = None
    return getattr(_thread_local, "sface_recognizer", None)


def decode_base64_image(base64_str):
    """
    Decodes a base64 image string (with or without data URI header) into an OpenCV BGR image.
    """
    try:
        if "," in base64_str:
            base64_str = base64_str.split(",", 1)[1]

        image_data = base64.b64decode(base64_str)
        np_arr = np.frombuffer(image_data, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Failed to decode image from buffer")
        return img
    except Exception as e:
        raise FaceRecognitionError(f"Invalid image format or corrupted base64 data: {str(e)}")


def detect_faces_yunet(image_bgr):
    """
    Detects faces in BGR image using Deep Learning YuNet.
    Returns: faces_array (N, 15) where each row contains [x, y, w, h, landmarks..., score]
    """
    detector = get_detector()
    if detector is None or image_bgr is None or image_bgr.size == 0:
        return None

    h, w = image_bgr.shape[:2]
    detector.setInputSize((w, h))
    _, faces = detector.detect(image_bgr)
    return faces


def detect_faces_haar(image_bgr):
    """Fallback face detection using OpenCV Haar Cascades."""
    if face_cascade_alt2 is None:
        return []
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
    faces = face_cascade_alt2.detectMultiScale(
        gray, scaleFactor=1.08, minNeighbors=4, minSize=(30, 30), flags=cv2.CASCADE_SCALE_IMAGE
    )
    if len(faces) == 0:
        faces = face_cascade_default.detectMultiScale(
            gray, scaleFactor=1.1, minNeighbors=4, minSize=(30, 30), flags=cv2.CASCADE_SCALE_IMAGE
        )
    return [(int(x), int(y), int(w), int(h)) for (x, y, w, h) in faces]


def _build_synthetic_yunet_face(x, y, w, h):
    """Constructs a 15-element face array from bounding box for SFace alignCrop fallback."""
    # Approximate 5 landmarks: right_eye, left_eye, nose, right_mouth, left_mouth
    re_x, re_y = x + 0.3 * w, y + 0.38 * h
    le_x, le_y = x + 0.7 * w, y + 0.38 * h
    n_x, n_y = x + 0.5 * w, y + 0.55 * h
    rm_x, rm_y = x + 0.35 * w, y + 0.75 * h
    lm_x, lm_y = x + 0.65 * w, y + 0.75 * h
    score = 0.95
    return np.array([x, y, w, h, re_x, re_y, le_x, le_y, n_x, n_y, rm_x, rm_y, lm_x, lm_y, score], dtype=np.float32)


def generate_face_encoding_from_image_path(image_path):
    """
    Loads an image from file path, verifies exactly ONE face is present,
    and returns the 128-dimensional deep face encoding list.
    """
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Image not found at path: {image_path}")

    img = cv2.imread(image_path)
    if img is None:
        raise FaceRecognitionError("Could not read image file. Ensure it is a valid image format.")

    return generate_face_encoding_from_bgr(img, enforce_single_face=True)


def generate_face_encoding_from_bgr(img_bgr, enforce_single_face=True):
    """
    Processes a BGR image array, validates face presence, extracts deep 128-d embedding via SFace.
    """
    if img_bgr is None or img_bgr.size == 0:
        raise FaceRecognitionError("Empty image provided.")

    recognizer = get_recognizer()
    if recognizer is None:
        raise FaceRecognitionError("Face recognizer neural network model is not available.")

    # 1. Detect faces using YuNet
    faces = detect_faces_yunet(img_bgr)
    face_count = len(faces) if faces is not None else 0

    target_face = None

    if face_count == 0:
        # Fallback to Haar cascade
        haar_boxes = detect_faces_haar(img_bgr)
        face_count = len(haar_boxes)
        if face_count == 0:
            raise NoFaceDetectedError("No face detected in the image. Please upload a clear front-facing photograph.")
        if enforce_single_face and face_count > 1:
            raise MultipleFacesDetectedError(f"Multiple faces detected ({face_count} faces found). Please upload an image containing only one person.")
        target_face = _build_synthetic_yunet_face(*haar_boxes[0])
    else:
        if enforce_single_face and face_count > 1:
            raise MultipleFacesDetectedError(f"Multiple faces detected ({face_count} faces found). Please upload an image containing only one person.")
        target_face = faces[0]

    # 2. Align face and extract 128-d feature
    try:
        aligned_face = recognizer.alignCrop(img_bgr, target_face)
        feature_vector = recognizer.feature(aligned_face)
        feature_list = feature_vector[0].tolist()
        return feature_list
    except Exception as ex:
        raise FaceRecognitionError(f"Feature extraction failed: {str(ex)}")


def compute_cosine_similarity(encoding1, encoding2):
    """
    Computes Cosine Similarity between two 128-dimensional encodings.
    Range: -1.0 to 1.0 (Higher is more similar. Same person >= 0.365).
    """
    recognizer = get_recognizer()
    arr1 = np.array([encoding1], dtype=np.float32)
    arr2 = np.array([encoding2], dtype=np.float32)

    if recognizer is not None:
        return float(recognizer.match(arr1, arr2, cv2.FaceRecognizerSF_FR_COSINE))

    # Numpy fallback
    dot = np.dot(arr1[0], arr2[0])
    norm1 = np.linalg.norm(arr1[0])
    norm2 = np.linalg.norm(arr2[0])
    if norm1 < 1e-6 or norm2 < 1e-6:
        return 0.0
    return float(dot / (norm1 * norm2))


def check_liveness_and_anti_spoof(face_chip_bgr):
    """
    Passive Liveness & Anti-Spoofing Assessment.
    Analyzes high-frequency texture, gradient variance (Laplacian), and chrominance
    diffusion to distinguish real human skin from digital screens (phones/tablets) or paper prints.

    Returns:
        (is_live: bool, liveness_score: float, reason: str)
    """
    if face_chip_bgr is None or face_chip_bgr.size == 0:
        return True, 1.0, "OK"

    try:
        # 1. Grayscale & Laplacian Texture Variance
        gray = cv2.cvtColor(face_chip_bgr, cv2.COLOR_BGR2GRAY)
        laplacian_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())

        # Severe blur / flat surface check:
        # A low-res printed photo or digital screen reflection has artificially low variance
        if laplacian_var < 18.0:
            return False, round(laplacian_var, 1), "Image is excessively flat or blurry (possible screen/paper spoof)"

        # 2. Chrominance Distribution in YCrCb color space
        # Real human skin exhibits natural dispersion in Cr and Cb channels.
        # Screen captures clamp chrominance, producing unnatural standard deviations.
        ycrcb = cv2.cvtColor(face_chip_bgr, cv2.COLOR_BGR2YCrCb)
        _, cr, cb = cv2.split(ycrcb)
        cr_std = float(np.std(cr))
        cb_std = float(np.std(cb))

        if cr_std < 2.0 and cb_std < 2.0:
            return False, round((cr_std + cb_std) / 2.0, 2), "Monochrome or washed-out texture detected (possible paper print)"

        # Normalize liveness confidence
        liveness_score = min(1.0, max(0.0, (laplacian_var - 18.0) / 250.0))
        return True, round(liveness_score, 2), "Live Human Verified"
    except Exception as ex:
        # Fail safe
        return True, 1.0, f"Liveness check note: {ex}"


def analyze_face_alignment(live_frame_bgr, target_face=None, is_multi_face=False):
    """
    Analyzes face positioning and posture in the frame to provide real-time
    voice and visual guidance (turn left, turn right, move closer, step back, center face).
    When is_multi_face=True, horizontal centering constraints are relaxed so that students
    standing on the left and right are properly analyzed and recognized without false rejection.
    """
    if live_frame_bgr is None or live_frame_bgr.size == 0:
        return {
            "valid": False,
            "code": "NO_FRAME",
            "message": "Camera feed not available.",
            "guidance_text": "Camera feed is inactive."
        }

    frame_h, frame_w = live_frame_bgr.shape[:2]

    if target_face is None:
        return {
            "valid": False,
            "code": "NO_FACE",
            "message": "No face detected in camera view. Please look directly into the camera.",
            "guidance_text": "No face detected. Please position your face inside the frame and look directly into the camera."
        }

    x, y, w, h = float(target_face[0]), float(target_face[1]), float(target_face[2]), float(target_face[3])
    cx = x + w / 2.0
    cy = y + h / 2.0

    # 1. Distance check: Too far from camera
    # In multi-face mode, 3 people might stand a little further back, so allow slightly smaller minimum size
    min_w = 0.07 * frame_w if is_multi_face else 0.15 * frame_w
    min_h = 0.07 * frame_h if is_multi_face else 0.15 * frame_h
    if w < min_w or h < min_h:
        return {
            "valid": False,
            "code": "MOVE_CLOSER",
            "message": "You are too far. Please move closer to the camera.",
            "guidance_text": "Please move a little closer to the camera."
        }

    # 2. Distance check: Too close to camera
    if w > 0.88 * frame_w or h > 0.88 * frame_h:
        return {
            "valid": False,
            "code": "STEP_BACK",
            "message": "You are too close. Please step back slightly.",
            "guidance_text": "Please step back slightly from the camera."
        }

    # 3. Horizontal centering (only enforced for single-person mode)
    if not is_multi_face:
        if cx < 0.22 * frame_w or cx > 0.78 * frame_w:
            return {
                "valid": False,
                "code": "MOVE_CENTER",
                "message": "Face is off-center. Please move your face to the center.",
                "guidance_text": "Please move your face to the center of the frame."
            }

    # 4. Vertical centering
    if cy < 0.10 * frame_h:
        return {
            "valid": False,
            "code": "LOWER_FACE",
            "message": "Face is too high. Please lower your face into the frame.",
            "guidance_text": "Please lower your face into the frame."
        }
    if cy > 0.90 * frame_h:
        return {
            "valid": False,
            "code": "RAISE_FACE",
            "message": "Face is too low. Please raise your face into the frame.",
            "guidance_text": "Please raise your face into the frame."
        }

    # 5. Face Turn / Pose Angle (Yaw) via landmarks
    if len(target_face) >= 14:
        re_x = float(target_face[4])
        le_x = float(target_face[6])
        n_x = float(target_face[8])

        d_re = abs(n_x - re_x)
        d_le = abs(le_x - n_x)

        if (d_re + d_le) > 10.0:
            yaw_ratio = d_re / (d_le + 1e-5)
            # When user is facing left/right
            if yaw_ratio < 0.35:
                return {
                    "valid": False,
                    "code": "TURN_LEFT",
                    "message": "Face turned. Please turn your face slightly to the left.",
                    "guidance_text": "Please turn your face slightly to the left to look straight at the camera."
                }
            elif yaw_ratio > 2.85:
                return {
                    "valid": False,
                    "code": "TURN_RIGHT",
                    "message": "Face turned. Please turn your face slightly to the right.",
                    "guidance_text": "Please turn your face slightly to the right to look straight at the camera."
                }

    return {
        "valid": True,
        "code": "OPTIMAL",
        "message": "Face position is optimal.",
        "guidance_text": "Face alignment is good. Hold still."
    }


def compare_multiple_faces_with_registered(live_frame_bgr, registered_students, max_faces=3):
    """
    Scans a live frame from webcam, detects all faces, and recognizes up to `max_faces` (default: 3)
    students simultaneously using SFace Cosine Similarity.
    
    Returns a dictionary:
    {
        "faces_count": int,
        "matched_count": int,
        "results": list of face result dicts (sorted left-to-right),
        "guidance_code": str,
        "guidance_text": str,
        "error_type": str or None,
        "message": str
    }
    """
    if not registered_students:
        return {
            "faces_count": 0,
            "matched_count": 0,
            "results": [],
            "message": "No students registered yet. Please register on Dashboard first.",
            "guidance_code": "NO_STUDENTS",
            "guidance_text": "No students registered in database. Please register first.",
            "error_type": "NO_STUDENTS"
        }

    if live_frame_bgr is None or live_frame_bgr.size == 0:
        return {
            "faces_count": 0,
            "matched_count": 0,
            "results": [],
            "message": "Camera feed not available.",
            "guidance_code": "NO_FRAME",
            "guidance_text": "Camera feed is inactive.",
            "error_type": "NO_FRAME"
        }

    recognizer = get_recognizer()
    if recognizer is None:
        return {
            "faces_count": 0,
            "matched_count": 0,
            "results": [],
            "message": "Face recognition model is not loaded.",
            "guidance_code": "MODEL_ERROR",
            "guidance_text": "Face recognition neural network is initializing.",
            "error_type": "MODEL_ERROR"
        }

    # 1. Detect faces in live frame using YuNet
    frame_used = live_frame_bgr
    raw_faces = detect_faces_yunet(live_frame_bgr)
    if raw_faces is None or len(raw_faces) == 0:
        # Try flipped frame
        flipped = cv2.flip(live_frame_bgr, 1)
        flipped_faces = detect_faces_yunet(flipped)
        if flipped_faces is not None and len(flipped_faces) > 0:
            raw_faces = flipped_faces
            frame_used = flipped

    # 2. Filter valid faces (minimum dimensions and detection score)
    valid_faces = []
    if raw_faces is not None and len(raw_faces) > 0:
        for f in raw_faces:
            w, h = float(f[2]), float(f[3])
            score = float(f[14]) if len(f) > 14 else 0.9
            if w >= 25 and h >= 25 and score >= 0.40:
                valid_faces.append(f)

    # Fallback to Haar cascade if YuNet returned nothing
    if len(valid_faces) == 0:
        haar_boxes = detect_faces_haar(frame_used)
        if haar_boxes:
            valid_faces = [_build_synthetic_yunet_face(*b) for b in haar_boxes if b[2] >= 25 and b[3] >= 25]

    # No face detected at all
    if len(valid_faces) == 0:
        return {
            "faces_count": 0,
            "matched_count": 0,
            "results": [],
            "message": "No face detected in camera view. Please look directly into the camera.",
            "guidance_code": "NO_FACE",
            "guidance_text": "No face detected. Please position your face inside the frame and look directly into the camera.",
            "error_type": "NO_FACE"
        }

    # 3. If more than max_faces detected, pick the largest max_faces by bounding area
    if len(valid_faces) > max_faces:
        selected_faces = sorted(valid_faces, key=lambda f: float(f[2]) * float(f[3]), reverse=True)[:max_faces]
    else:
        selected_faces = valid_faces

    # Sort selected faces from Left to Right (by X coordinate)
    selected_faces = sorted(selected_faces, key=lambda f: float(f[0]))

    fh, fw = frame_used.shape[:2]
    is_multi = len(selected_faces) > 1

    face_embeddings = []
    face_boxes = []
    face_alignments = []
    face_liveness = []

    # 4. Extract aligned deep embeddings for each face
    for f in selected_faces:
        x, y, w, h = int(f[0]), int(f[1]), int(f[2]), int(f[3])
        # Clamp bounding box
        x_clamped = max(0, min(x, fw - 1))
        y_clamped = max(0, min(y, fh - 1))
        w_clamped = max(10, min(w, fw - x_clamped))
        h_clamped = max(10, min(h, fh - y_clamped))
        box = (x_clamped, y_clamped, w_clamped, h_clamped)
        face_boxes.append(box)

        align = analyze_face_alignment(frame_used, f, is_multi_face=is_multi)
        face_alignments.append(align)

        # Passive Liveness / Anti-Spoofing assessment
        chip = frame_used[y_clamped:y_clamped+h_clamped, x_clamped:x_clamped+w_clamped]
        is_live, liveness_score, liveness_msg = check_liveness_and_anti_spoof(chip)
        face_liveness.append((is_live, liveness_score, liveness_msg))

        try:
            aligned_face = recognizer.alignCrop(frame_used, f)
            feat = recognizer.feature(aligned_face)
            face_embeddings.append(feat[0].tolist())
        except Exception as ex:
            print(f"[RECOGNITION] Feature extraction failed for face at {box}: {ex}")
            face_embeddings.append(None)

    # 5. Compute pairwise Cosine Similarities against registered students
    candidates = []
    for face_idx, feat in enumerate(face_embeddings):
        if feat is None or len(feat) != 128:
            continue
        for student in registered_students:
            reg_enc = student.get("face_encoding")
            if not reg_enc or len(reg_enc) != 128:
                continue
            sim = compute_cosine_similarity(feat, reg_enc)
            candidates.append((sim, face_idx, student))

    # Sort candidate pairs by similarity descending
    candidates.sort(key=lambda c: c[0], reverse=True)

    assigned_faces = set()
    assigned_student_ids = set()
    face_results = [None] * len(selected_faces)

    # 6. Greedily match best non-overlapping student-to-face pairs
    for sim, face_idx, student in candidates:
        if face_idx in assigned_faces or student["id"] in assigned_student_ids:
            continue
        if sim >= COSINE_MATCH_THRESHOLD:
            assigned_faces.add(face_idx)
            assigned_student_ids.add(student["id"])
            confidence_pct = min(99.8, max(75.0, round(75.0 + ((sim - COSINE_MATCH_THRESHOLD) / (0.80 - COSINE_MATCH_THRESHOLD)) * 24.8, 1)))
            
            live_ok, live_score, live_msg = face_liveness[face_idx]
            print(f"[RECOGNITION] Matched Face #{face_idx + 1} -> {student['name']} | Sim: {sim:.4f} >= {COSINE_MATCH_THRESHOLD} | Liveness: {live_score} ({live_msg})")
            face_results[face_idx] = {
                "matched": True,
                "student": student,
                "confidence": confidence_pct,
                "similarity": round(sim, 4),
                "is_live": live_ok,
                "liveness_score": live_score,
                "liveness_message": live_msg,
                "face_box": face_boxes[face_idx],
                "name": student["name"],
                "enrollment_number": student["enrollment_number"],
                "image_path": student.get("image_path"),
                "message": f"Face recognized: {student['name']}",
                "guidance_code": "MATCHED",
                "guidance_text": f"Welcome {student['name']}, your face is recognized.",
                "error_type": None
            }

    # 7. For any unassigned faces (unknown individual or alignment guidance)
    for face_idx in range(len(selected_faces)):
        if face_results[face_idx] is not None:
            continue

        align = face_alignments[face_idx]
        feat = face_embeddings[face_idx]
        max_sim = 0.0
        if feat:
            for student in registered_students:
                reg_enc = student.get("face_encoding")
                if reg_enc and len(reg_enc) == 128:
                    s = compute_cosine_similarity(feat, reg_enc)
                    if s > max_sim:
                        max_sim = s

        if not align["valid"] and align["code"] in ["TURN_LEFT", "TURN_RIGHT", "MOVE_CLOSER", "STEP_BACK", "MOVE_CENTER", "LOWER_FACE", "RAISE_FACE"]:
            face_results[face_idx] = {
                "matched": False,
                "student": None,
                "confidence": 0.0,
                "similarity": round(max_sim, 4),
                "face_box": face_boxes[face_idx],
                "name": "Unknown Individual",
                "enrollment_number": "Alignment Issue",
                "image_path": None,
                "message": align["message"],
                "guidance_code": align["code"],
                "guidance_text": align["guidance_text"],
                "error_type": "ALIGNMENT_GUIDE"
            }
        else:
            face_results[face_idx] = {
                "matched": False,
                "student": None,
                "confidence": 0.0,
                "similarity": round(max_sim, 4),
                "face_box": face_boxes[face_idx],
                "name": "Unknown Individual",
                "enrollment_number": "No Record",
                "image_path": None,
                "message": "Unknown Face - This person is not registered in the database.",
                "guidance_code": "UNKNOWN_FACE",
                "guidance_text": "Unknown face detected. This individual is not registered in the database.",
                "error_type": "UNKNOWN_FACE"
            }

    matched_count = sum(1 for r in face_results if r and r.get("matched"))
    first_res = face_results[0] if face_results else None

    return {
        "faces_count": len(face_results),
        "matched_count": matched_count,
        "results": face_results,
        "guidance_code": "MATCHED" if matched_count > 0 else (first_res.get("guidance_code") if first_res else "UNKNOWN"),
        "guidance_text": first_res.get("guidance_text", "") if first_res else "",
        "error_type": None if matched_count > 0 else (first_res.get("error_type") if first_res else "NO_FACE"),
        "message": f"Processed {len(face_results)} face(s): {matched_count} recognized."
    }


def compare_face_with_registered(live_frame_bgr, registered_students):
    """
    Backwards-compatible wrapper: Scans a live frame from webcam, detects primary face,
    and returns a single face recognition result dict.
    """
    multi = compare_multiple_faces_with_registered(live_frame_bgr, registered_students, max_faces=1)
    if multi.get("faces_count", 0) == 0:
        return {
            "matched": False,
            "student": None,
            "confidence": 0.0,
            "similarity": 0.0,
            "face_box": None,
            "message": multi.get("message", "No face detected in camera view."),
            "guidance_code": multi.get("guidance_code", "NO_FACE"),
            "guidance_text": multi.get("guidance_text", "No face detected. Please position your face inside the frame."),
            "error_type": multi.get("error_type", "NO_FACE")
        }

    return multi["results"][0]
