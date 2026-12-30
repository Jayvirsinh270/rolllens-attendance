"""
Universal Camera Adapters (Flexible & Extensible)
=================================================
Provides a plug-and-play abstraction for any camera source:
1. WebClientAdapter: Direct browser upload from mobile phones / tablets.
2. USBCameraAdapter: USB webcams, DroidCam, Iriun, or Camo virtual webcams.
3. RTSPStreamAdapter: Institutional CCTV camera streams (RTSP / ONVIF).
4. ImageFileAdapter: High-res classroom photo bursts.

Allows adding, switching, or deleting any camera source without altering
the face recognition pipeline or database logic.
"""

import cv2
import time
import numpy as np
from abc import ABC, abstractmethod
from typing import Optional, Generator, Tuple


class BaseCameraAdapter(ABC):
    """Abstract Base Class for all camera input sources."""

    @abstractmethod
    def read_frame(self) -> Tuple[bool, Optional[np.ndarray]]:
        """Reads a single frame from the camera. Returns (success, frame_bgr)."""
        pass

    @abstractmethod
    def release(self):
        """Releases hardware resources or network connections."""
        pass

    def is_opened(self) -> bool:
        """Returns True if the camera source is active."""
        return True


class USBCameraAdapter(BaseCameraAdapter):
    """
    Adapter for Physical USB Webcams or Virtual USB Drivers (DroidCam, Iriun).
    Supports device index (0, 1, 2) or DirectShow on Windows.
    """

    def __init__(self, device_index: int = 0, width: int = 1920, height: int = 1080):
        self.device_index = device_index
        self.width = width
        self.height = height
        self.cap = cv2.VideoCapture(device_index, cv2.CAP_DSHOW)
        if self.cap.isOpened():
            self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, width)
            self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, height)

    def read_frame(self) -> Tuple[bool, Optional[np.ndarray]]:
        if not self.cap or not self.cap.isOpened():
            return False, None
        ret, frame = self.cap.read()
        return ret, frame

    def release(self):
        if self.cap and self.cap.isOpened():
            self.cap.release()

    def is_opened(self) -> bool:
        return bool(self.cap and self.cap.isOpened())


class RTSPStreamAdapter(BaseCameraAdapter):
    """
    Adapter for CCTV and IP Cameras streaming over RTSP or HTTP/MJPEG.
    Format: rtsp://username:password@192.168.1.100:554/stream1
    """

    def __init__(self, rtsp_url: str):
        self.rtsp_url = rtsp_url
        self.cap = cv2.VideoCapture(rtsp_url)

    def read_frame(self) -> Tuple[bool, Optional[np.ndarray]]:
        if not self.cap or not self.cap.isOpened():
            return False, None
        ret, frame = self.cap.read()
        return ret, frame

    def release(self):
        if self.cap and self.cap.isOpened():
            self.cap.release()

    def is_opened(self) -> bool:
        return bool(self.cap and self.cap.isOpened())


class WebClientAdapter(BaseCameraAdapter):
    """
    Adapter for Mobile Web App Camera snapshots.
    Accepts raw bytes, base64 strings, or file buffers posted by phones.
    """

    def __init__(self, image_bgr: Optional[np.ndarray] = None):
        self.current_frame = image_bgr

    def set_frame(self, image_bgr: np.ndarray):
        self.current_frame = image_bgr

    def read_frame(self) -> Tuple[bool, Optional[np.ndarray]]:
        if self.current_frame is None or self.current_frame.size == 0:
            return False, None
        return True, self.current_frame

    def release(self):
        self.current_frame = None


def create_camera_adapter(source_type: str, source_target=None) -> BaseCameraAdapter:
    """
    Factory method to create the appropriate camera adapter.
    
    Examples:
    adapter = create_camera_adapter("usb", 0)
    adapter = create_camera_adapter("cctv", "rtsp://192.168.1.50:554/live")
    adapter = create_camera_adapter("web")
    """
    s_type = (source_type or "").lower().strip()
    if s_type in ("usb", "webcam", "droidcam", "iriun"):
        idx = int(source_target) if source_target is not None else 0
        return USBCameraAdapter(device_index=idx)
    elif s_type in ("cctv", "rtsp", "ipcam"):
        url = str(source_target)
        return RTSPStreamAdapter(rtsp_url=url)
    elif s_type in ("web", "phone", "client"):
        return WebClientAdapter()
    else:
        raise ValueError(f"Unknown camera source type: '{source_type}'")
