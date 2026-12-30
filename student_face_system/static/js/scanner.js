/**
 * Face Scanner — Camera Stream & Facial Recognition Interaction Engine
 * Features: Deep Learning Face Verification, Unknown Face Rejection,
 * Real-Time Face Alignment / Pose Guidance with English Voice Assistant.
 */

document.addEventListener("DOMContentLoaded", () => {
  const video = document.getElementById("webcam-video");
  const canvas = document.getElementById("webcam-canvas");
  const placeholder = document.getElementById("webcam-placeholder");
  const cameraLiveDot = document.getElementById("camera-live-dot");
  const cameraStatusText = document.getElementById("camera-status-text");
  const scanLaser = document.getElementById("scan-laser");
  const faceTargetBox = document.getElementById("face-target-box");
  const fpsCounter = document.getElementById("fps-counter");
  const hintText = document.getElementById("scanner-hint-text");

  // Controls
  const btnStartCamera = document.getElementById("btn-start-camera");
  const btnScanFace = document.getElementById("btn-scan-face");
  const btnAutoScan = document.getElementById("btn-auto-scan");
  const autoScanLabel = document.getElementById("auto-scan-label");
  const btnVoiceGuide = document.getElementById("btn-voice-guide");
  const voiceGuideLabel = document.getElementById("voice-guide-label");
  const btnStopCamera = document.getElementById("btn-stop-camera");
  const btnRefreshStream = document.getElementById("btn-refresh-stream");

  // Camera Source & Mirror Controls
  const cameraSelect = document.getElementById("camera-select");
  const btnRefreshCameras = document.getElementById("btn-refresh-cameras");
  const btnToggleMirror = document.getElementById("btn-toggle-mirror");
  const mirrorStatusLabel = document.getElementById("mirror-status-label");

  // Result Elements
  const resultBanner = document.getElementById("result-banner");
  const resultPhoto = document.getElementById("result-photo");
  const resultAvatarRing = document.getElementById("result-avatar-ring");
  const resultName = document.getElementById("result-name");
  const resultEnrollment = document.getElementById("result-enrollment");
  const resultStatusBadge = document.getElementById("result-status-badge");
  const resultDate = document.getElementById("result-date");
  const resultTime = document.getElementById("result-time");
  const resultConfidence = document.getElementById("result-confidence");

  // Multi-Face Recognition Elements & Canvas
  const overlayCanvas = document.getElementById("overlay-canvas");
  const overlayCtx = overlayCanvas ? overlayCanvas.getContext("2d") : null;
  const targetZones = [
    document.getElementById("zone-1"),
    document.getElementById("zone-2"),
    document.getElementById("zone-3")
  ];
  const slotCards = [
    document.getElementById("slot-card-0"),
    document.getElementById("slot-card-1"),
    document.getElementById("slot-card-2")
  ];
  const slotPhotos = [
    document.getElementById("slot-photo-0"),
    document.getElementById("slot-photo-1"),
    document.getElementById("slot-photo-2")
  ];
  const slotNames = [
    document.getElementById("slot-name-0"),
    document.getElementById("slot-name-1"),
    document.getElementById("slot-name-2")
  ];
  const slotEnrollments = [
    document.getElementById("slot-enrollment-0"),
    document.getElementById("slot-enrollment-1"),
    document.getElementById("slot-enrollment-2")
  ];
  const slotBadges = [
    document.getElementById("slot-badge-0"),
    document.getElementById("slot-badge-1"),
    document.getElementById("slot-badge-2")
  ];
  const slotMetas = [
    document.getElementById("slot-meta-0"),
    document.getElementById("slot-meta-1"),
    document.getElementById("slot-meta-2")
  ];

  // Today Stream Table
  const streamTbody = document.getElementById("stream-tbody");

  let mediaStream = null;
  let isScanning = false;
  let autoScanInterval = null;
  let isAutoScanEnabled = false;
  let isVoiceEnabled = true;
  let lastScanTimestamp = 0;
  let lastGuidanceSpeechTime = 0;
  let lastSpokenText = "";

  // Web Audio Synthesizer for Audio Feedback Tones
  const audioCtx = (window.AudioContext || window.webkitAudioContext) ? new (window.AudioContext || window.webkitAudioContext)() : null;

  function playSound(type) {
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      const now = audioCtx.currentTime;

      if (type === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now); // D5
        osc.frequency.setValueAtTime(880.00, now + 0.1); // A5
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      } else if (type === 'warning') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(370, now + 0.12);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === 'guide') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      }
    } catch (e) {
      console.warn("Audio playback not allowed:", e);
    }
  }

  // English Voice Announcement Engine (Web Speech API)
  function speakVoice(text, isHighPriority = false) {
    if (!isVoiceEnabled || !('speechSynthesis' in window)) return;

    const now = Date.now();
    if (!isHighPriority && text === lastSpokenText && now - lastGuidanceSpeechTime < 4000) {
      return;
    }
    if (!isHighPriority && now - lastGuidanceSpeechTime < 2800) {
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.05;
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);

      lastGuidanceSpeechTime = now;
      lastSpokenText = text;
    } catch (err) {
      console.warn("Voice assistant error:", err);
    }
  }

  // Voice Guidance Toggle
  if (btnVoiceGuide) {
    btnVoiceGuide.addEventListener("click", () => {
      isVoiceEnabled = !isVoiceEnabled;
      if (isVoiceEnabled) {
        btnVoiceGuide.classList.remove("btn-danger");
        btnVoiceGuide.classList.add("btn-secondary");
        voiceGuideLabel.textContent = "Voice: ON";
        showToast("English Voice Guidance activated.", "success");
        speakVoice("Voice guidance enabled.", true);
      } else {
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        btnVoiceGuide.classList.remove("btn-secondary");
        btnVoiceGuide.classList.add("btn-danger");
        voiceGuideLabel.textContent = "Voice: OFF";
        showToast("Voice Guidance muted.", "warning");
      }
    });
  }

  // Camera Device State
  let availableCameras = [];
  let selectedCameraId = localStorage.getItem("faceguard_preferred_camera_id") || "";
  let isMirrored = localStorage.getItem("faceguard_camera_mirrored") !== "false"; // Default mirror ON

  // Mirror view management
  function applyMirrorState() {
    if (isMirrored) {
      video.classList.remove("unmirrored");
      if (mirrorStatusLabel) mirrorStatusLabel.textContent = "Mirror: ON";
      if (btnToggleMirror) btnToggleMirror.classList.add("active");
    } else {
      video.classList.add("unmirrored");
      if (mirrorStatusLabel) mirrorStatusLabel.textContent = "Mirror: OFF";
      if (btnToggleMirror) btnToggleMirror.classList.remove("active");
    }
  }

  // Toggle Mirror on Button Click
  if (btnToggleMirror) {
    btnToggleMirror.addEventListener("click", () => {
      isMirrored = !isMirrored;
      localStorage.setItem("faceguard_camera_mirrored", isMirrored);
      applyMirrorState();
      showToast(`Camera Mirror: ${isMirrored ? "ON (Selfie Mode)" : "OFF (Natural View)"}`, "success");
    });
  }

  // Device Enumeration & USB Webcam Auto-Detection
  async function updateCameraDeviceList(preserveSelection = true) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      if (cameraSelect) {
        cameraSelect.innerHTML = `<option value="">Default Camera</option>`;
      }
      return;
    }

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(d => d.kind === "videoinput");
      availableCameras = videoDevices;

      if (cameraSelect) {
        cameraSelect.innerHTML = "";

        if (videoDevices.length === 0) {
          const opt = document.createElement("option");
          opt.value = "";
          opt.textContent = "No camera devices detected";
          cameraSelect.appendChild(opt);
          return;
        }

        let detectedUsbCameraId = null;
        let savedCameraFound = false;

        videoDevices.forEach((device, index) => {
          const opt = document.createElement("option");
          opt.value = device.deviceId;

          let rawLabel = device.label || `Camera ${index + 1}`;
          const lower = rawLabel.toLowerCase();

          // Intelligent USB / External Camera Detection
          const isUsb = lower.includes("usb") || lower.includes("external") || 
                        lower.includes("2mp") || lower.includes("web cam") ||
                        lower.includes("webcam") || lower.includes("hd camera") ||
                        lower.includes("droidcam") || lower.includes("c920") || 
                        lower.includes("c922") || lower.includes("c930") ||
                        lower.includes("fhd") || lower.includes("hd webcam") ||
                        lower.includes("plug") || lower.includes("uvc") ||
                        lower.includes("enter") || lower.includes("quantum") ||
                        lower.includes("zebronics") || lower.includes("intex") ||
                        lower.includes("logitech");

          const isIntegrated = lower.includes("integrated") || lower.includes("internal") || 
                               lower.includes("front") || lower.includes("built-in") || 
                               lower.includes("facetime") || lower.includes("rear");

          let displayLabel = rawLabel;
          if (isUsb) {
            displayLabel = `📷 [USB Webcam] ${rawLabel}`;
            if (!detectedUsbCameraId) detectedUsbCameraId = device.deviceId;
          } else if (isIntegrated) {
            displayLabel = `💻 [Laptop Built-in] ${rawLabel}`;
          } else {
            // Secondary camera if multiple
            if (videoDevices.length > 1 && index > 0 && !detectedUsbCameraId) {
              displayLabel = `📷 [External / Secondary] ${rawLabel}`;
              detectedUsbCameraId = device.deviceId;
            } else {
              displayLabel = `📹 ${rawLabel}`;
            }
          }

          opt.textContent = displayLabel;

          if (device.deviceId && device.deviceId === selectedCameraId) {
            opt.selected = true;
            savedCameraFound = true;
          }

          cameraSelect.appendChild(opt);
        });

        // Smart Selection Preference:
        // 1. If saved selection matches a present device, keep it.
        // 2. Else if an external USB webcam is detected, automatically select it!
        // 3. Otherwise, select the first device available.
        if (!savedCameraFound || !preserveSelection) {
          if (detectedUsbCameraId) {
            selectedCameraId = detectedUsbCameraId;
            cameraSelect.value = detectedUsbCameraId;
            localStorage.setItem("faceguard_preferred_camera_id", selectedCameraId);
          } else if (videoDevices.length > 0) {
            selectedCameraId = videoDevices[0].deviceId;
            cameraSelect.value = selectedCameraId;
          }
        }
      }
    } catch (err) {
      console.warn("Camera device enumeration notice:", err);
    }
  }

  // Camera Selector Change Handler (Live Switch)
  if (cameraSelect) {
    cameraSelect.addEventListener("change", async (e) => {
      selectedCameraId = e.target.value;
      localStorage.setItem("faceguard_preferred_camera_id", selectedCameraId);
      
      // If camera is currently running, switch live stream immediately
      if (mediaStream) {
        showToast("Switching video feed to selected camera...", "success");
        await startCameraStream(selectedCameraId);
      }
    });
  }

  // Refresh Camera Devices Button
  if (btnRefreshCameras) {
    btnRefreshCameras.addEventListener("click", async () => {
      await updateCameraDeviceList(false);
      showToast("Camera devices refreshed.", "success");
    });
  }

  // Hotplug Listener: detect when USB camera is plugged in or removed
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener("devicechange", async () => {
      console.log("Device change detected (USB Camera plugged/unplugged).");
      await updateCameraDeviceList(true);
      showToast("Camera device list updated (Hardware change detected).", "success");
    });
  }

  // Sleep utility for driver release
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Multi-tier Camera Stream Acquisition (Handles 2MP USB Webcams, strict drivers & resolution mismatches)
  async function acquireMediaStream(deviceId) {
    const constraintTiers = [
      // Tier 1: Exact device ID with 720p ideal
      deviceId ? {
        video: {
          deviceId: { exact: deviceId },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      } : null,

      // Tier 2: Exact device ID with 640x480 (standard for 2MP USB webcams)
      deviceId ? {
        video: {
          deviceId: { exact: deviceId },
          width: { ideal: 640 },
          height: { ideal: 480 }
        },
        audio: false
      } : null,

      // Tier 3: Exact device ID without resolution constraints
      deviceId ? {
        video: {
          deviceId: { exact: deviceId }
        },
        audio: false
      } : null,

      // Tier 4: Ideal device ID with ideal 720p
      deviceId ? {
        video: {
          deviceId: { ideal: deviceId },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      } : null,

      // Tier 5: Ideal device ID generic
      deviceId ? {
        video: {
          deviceId: { ideal: deviceId }
        },
        audio: false
      } : null,

      // Tier 6: FacingMode user
      {
        video: { facingMode: "user" },
        audio: false
      },

      // Tier 7: Ultimate video fallback
      {
        video: true,
        audio: false
      }
    ].filter(Boolean);

    let lastError = null;
    for (let i = 0; i < constraintTiers.length; i++) {
      try {
        console.log(`[Camera Engine] Trying constraint tier ${i + 1}:`, constraintTiers[i]);
        const stream = await navigator.mediaDevices.getUserMedia(constraintTiers[i]);
        if (stream && stream.getVideoTracks().length > 0) {
          console.log(`[Camera Engine] Stream successfully acquired on tier ${i + 1}`);
          return stream;
        }
      } catch (err) {
        console.warn(`[Camera Engine] Tier ${i + 1} failed:`, err.name, err.message);
        lastError = err;
        await sleep(120);
      }
    }

    throw lastError || new Error("Unable to establish camera stream.");
  }

  // Start Camera Stream Implementation
  async function startCameraStream(targetDeviceId = null) {
    try {
      btnStartCamera.disabled = true;
      hintText.innerHTML = "🔄 Connecting to selected camera...";

      // 1. Stop any existing stream tracks cleanly
      if (mediaStream) {
        mediaStream.getTracks().forEach(track => {
          try { track.stop(); } catch (e) {}
        });
        mediaStream = null;
      }
      video.srcObject = null;

      // 2. Small pause so Windows USB DirectShow/MediaFoundation driver releases hardware
      await sleep(250);

      const deviceIdToUse = targetDeviceId || selectedCameraId || undefined;
      const stream = await acquireMediaStream(deviceIdToUse);

      mediaStream = stream;
      video.srcObject = mediaStream;

      // 3. Safe video playback with event listeners and safety timeout
      await new Promise((resolve) => {
        let isDone = false;
        const complete = () => {
          if (!isDone) {
            isDone = true;
            video.play().catch(e => console.warn("Video play notice:", e)).finally(resolve);
          }
        };

        video.onloadedmetadata = complete;
        video.oncanplay = complete;
        setTimeout(complete, 1200); // 1.2s safety fallback
      });

      // 4. Refresh list to update labels now that permission is active
      await updateCameraDeviceList(true);

      const activeTrack = mediaStream.getVideoTracks()[0];
      const activeLabel = activeTrack ? activeTrack.label : "Camera";

      placeholder.style.display = "none";
      cameraLiveDot.classList.remove("idle");
      cameraStatusText.textContent = "LIVE (3-PERSON SCAN)";
      hintText.innerHTML = `🎯 Multi-Face Scanner Active: Up to 3 persons can scan together (${escapeHtml(activeLabel)})`;

      btnStartCamera.disabled = true;
      btnScanFace.disabled = false;
      btnAutoScan.disabled = false;
      btnStopCamera.disabled = false;

      // Automatically engage Auto-Scan when camera starts so 3 persons can scan together seamlessly!
      if (!isAutoScanEnabled) {
        toggleAutoScan(true);
      }

      showToast(`Connected: ${activeLabel} — Multi-face scanning active!`, "success");
      speakVoice("Camera started. Up to three students can scan together.", true);
    } catch (err) {
      console.error("Camera access error:", err);
      let errMsg = "Unable to connect to the camera.";
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        errMsg = "Camera permission was denied. Please allow camera permissions in your browser URL bar.";
      } else if (err.name === "NotReadableError" || err.name === "TrackStartError") {
        errMsg = "Camera is busy or locked by another app (e.g. Windows Camera, Zoom, Teams, Meet). Please close other apps and try again.";
      } else if (err.name === "NotFoundError" || err.name === "OverconstrainedError" || err.name === "DevicesNotFoundError") {
        errMsg = "USB Camera device is not responding. Please re-plug the USB cable into your laptop.";
      }
      showToast(errMsg, "error");
      hintText.innerHTML = `<span style="color: var(--accent-rose);">❌ ${escapeHtml(errMsg)}</span>`;
      btnStartCamera.disabled = false;
    }
  }

  // Camera Management Buttons
  btnStartCamera.addEventListener("click", () => {
    startCameraStream(selectedCameraId);
  });

  btnStopCamera.addEventListener("click", stopCamera);

  function stopCamera() {
    if (isAutoScanEnabled) {
      toggleAutoScan(false);
    }

    if (mediaStream) {
      mediaStream.getTracks().forEach(track => track.stop());
      mediaStream = null;
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    clearOverlay();
    renderMultiSlots([], "Camera is Offline. Click 'Start Camera' to initiate scanning.", "waiting");

    video.srcObject = null;
    placeholder.style.display = "flex";
    cameraLiveDot.classList.add("idle");
    cameraStatusText.textContent = "OFFLINE";
    hintText.innerHTML = "Stand approximately 2-3 feet from camera. Up to 3 persons scan together!";

    btnStartCamera.disabled = false;
    btnScanFace.disabled = true;
    btnAutoScan.disabled = true;
    btnStopCamera.disabled = true;
    scanLaser.classList.remove("scanning");
    faceTargetBox.classList.remove("active", "error", "guide");
  }

  // Scan Face Function
  btnScanFace.addEventListener("click", () => {
    performScan(false);
  });

  // Clear HUD Canvas Overlay & Target Zones
  function clearOverlay() {
    if (overlayCtx && overlayCanvas) {
      overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    }
    targetZones.forEach(z => {
      if (z) z.className = "target-zone";
    });
  }

  // Draw Real-Time Bounding Boxes & Names for up to 3 faces
  function drawBoundingBoxes(results, frameW, frameH) {
    if (!overlayCanvas || !overlayCtx || !video) return;

    const displayW = video.clientWidth || overlayCanvas.clientWidth || 640;
    const displayH = video.clientHeight || overlayCanvas.clientHeight || 480;

    overlayCanvas.width = displayW;
    overlayCanvas.height = displayH;
    overlayCtx.clearRect(0, 0, displayW, displayH);

    if (!results || results.length === 0) return;

    const scaleX = displayW / (frameW || 640);
    const scaleY = displayH / (frameH || 480);

    results.forEach((item, index) => {
      const box = item.face_box;
      if (!box || box.length < 4) return;

      const x = box[0] * scaleX;
      const y = box[1] * scaleY;
      const w = box[2] * scaleX;
      const h = box[3] * scaleY;

      let strokeColor = "#ef4444";
      let fillColor = "rgba(239, 68, 68, 0.14)";
      let tagBg = "rgba(239, 68, 68, 0.95)";
      let labelText = "❌ Unknown Face";
      let zoneClass = "error";

      if (item.matched) {
        if (item.already_scanned) {
          strokeColor = "#f59e0b";
          fillColor = "rgba(245, 158, 11, 0.15)";
          tagBg = "rgba(245, 158, 11, 0.95)";
          labelText = `⚠️ ${item.name} (Logged)`;
          zoneClass = "already";
        } else {
          strokeColor = "#10b981";
          fillColor = "rgba(16, 185, 129, 0.18)";
          tagBg = "rgba(16, 185, 129, 0.95)";
          labelText = `✓ ${item.name} (${item.confidence || 98}%)`;
          zoneClass = "active";
        }
      }

      // Draw bounding box
      overlayCtx.save();
      overlayCtx.lineWidth = 2.5;
      overlayCtx.strokeStyle = strokeColor;
      overlayCtx.fillStyle = fillColor;

      overlayCtx.beginPath();
      if (typeof overlayCtx.roundRect === "function") {
        overlayCtx.roundRect(x, y, w, h, 8);
      } else {
        overlayCtx.rect(x, y, w, h);
      }
      overlayCtx.stroke();
      overlayCtx.fill();

      // Label background & text
      overlayCtx.font = "bold 12px Inter, system-ui, sans-serif";
      const textMetrics = overlayCtx.measureText(labelText);
      const tagW = textMetrics.width + 16;
      const tagH = 22;
      const tagX = Math.max(0, Math.min(x, displayW - tagW));
      const tagY = Math.max(0, y - tagH - 4);

      overlayCtx.fillStyle = tagBg;
      overlayCtx.beginPath();
      if (typeof overlayCtx.roundRect === "function") {
        overlayCtx.roundRect(tagX, tagY, tagW, tagH, 4);
      } else {
        overlayCtx.rect(tagX, tagY, tagW, tagH);
      }
      overlayCtx.fill();

      overlayCtx.fillStyle = "#ffffff";
      overlayCtx.fillText(labelText, tagX + 8, tagY + 15);
      overlayCtx.restore();

      // Highlight target zone based on horizontal position
      const centerX = x + w / 2;
      let zoneIdx = 1; // Center
      if (centerX < displayW * 0.38) zoneIdx = 0; // Left
      else if (centerX > displayW * 0.62) zoneIdx = 2; // Right

      if (targetZones[zoneIdx]) {
        targetZones[zoneIdx].className = `target-zone ${zoneClass}`;
      }
    });

    // Auto-clear overlay after 2.8 seconds
    setTimeout(() => {
      clearOverlay();
    }, 2800);
  }

  // Update 3 Multi-Face Result Slots
  function renderMultiSlots(results, summaryMessage, overallStatusClass) {
    if (resultBanner) {
      resultBanner.className = `result-status-banner ${overallStatusClass || 'waiting'}`;
      resultBanner.textContent = summaryMessage || "Face Scan Processed";
    }

    const items = results || [];

    for (let i = 0; i < 3; i++) {
      const card = slotCards[i];
      const photo = slotPhotos[i];
      const name = slotNames[i];
      const enroll = slotEnrollments[i];
      const badge = slotBadges[i];
      const meta = slotMetas[i];

      if (!card) continue;

      if (i < items.length) {
        const item = items[i];
        if (item.matched) {
          if (item.already_scanned) {
            card.className = "student-slot-card active-already";
            badge.innerHTML = '<span class="badge badge-already-scanned">ALREADY SCANNED</span>';
            meta.innerHTML = `<span>Logged at ${escapeHtml(item.scan_time || '--')} • ${item.confidence || 95}% match</span>`;
          } else {
            card.className = "student-slot-card active-done";
            badge.innerHTML = '<span class="badge badge-done">✓ DONE</span>';
            meta.innerHTML = `<span class="text-emerald fw-bold">Verified at ${escapeHtml(item.scan_time || '--')} • ${item.confidence || 98}%</span>`;
          }
          name.textContent = item.name || "--";
          enroll.textContent = item.enrollment_number || "--";
          photo.src = item.image_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=160';
        } else {
          card.className = "student-slot-card active-error";
          badge.innerHTML = '<span class="badge badge-unknown">⚠️ UNKNOWN</span>';
          name.textContent = item.name || "Unknown Individual";
          enroll.textContent = item.enrollment_number || "Not in database";
          meta.innerHTML = '<span style="color: var(--accent-rose);">Unregistered Individual</span>';
          photo.src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=160';
        }
      } else {
        // Slot waiting/standby
        card.className = "student-slot-card standby";
        badge.innerHTML = '<span class="badge badge-not-scanned">STANDBY</span>';
        name.textContent = `Awaiting Person ${i + 1}`;
        enroll.textContent = "Ready to scan";
        meta.innerHTML = '<span class="slot-meta-tag">Waiting for student</span>';
        photo.src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=160';
      }
    }

    // Keep legacy single-student elements updated with primary match
    if (items.length > 0) {
      const primary = items.find(it => it.matched) || items[0];
      if (resultName) resultName.textContent = primary.name;
      if (resultEnrollment) resultEnrollment.textContent = primary.enrollment_number;
      if (resultPhoto && primary.image_url) resultPhoto.src = primary.image_url;
      if (resultDate) resultDate.textContent = primary.scan_date || "--";
      if (resultTime) resultTime.textContent = primary.scan_time || "--";
      if (resultConfidence) resultConfidence.textContent = `${primary.confidence || 0}%`;
    }
  }

  async function performScan(isAuto = false) {
    if (!mediaStream || isScanning) return;

    // Cooldown check for auto-scan
    const now = Date.now();
    if (isAuto && now - lastScanTimestamp < 2200) {
      return;
    }

    isScanning = true;
    scanLaser.classList.add("scanning");

    if (!isAuto) {
      btnScanFace.disabled = true;
      btnScanFace.innerHTML = `
        <div class="spinner"></div>
        <span>Scanning (Up to 3)...</span>
      `;
    }

    try {
      // 1. Capture current frame from video element
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const base64Image = canvas.toDataURL("image/jpeg", 0.90);

      // 2. Send frame to /scan endpoint with logged-in teacher ID
      const response = await fetch("/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: base64Image,
          teacher_id: window.LOGGED_IN_TEACHER_ID || null
        })
      });

      const result = await response.json();

      if (response.ok && result.faces_count > 0) {
        lastScanTimestamp = Date.now();

        // Draw bounding boxes on live camera HUD
        drawBoundingBoxes(result.results, canvas.width, canvas.height);

        const newScans = result.new_scan_count || 0;
        const matchedCount = result.matched_count || 0;
        const totalFaces = result.faces_count || 0;

        let statusClass = "failed";
        if (newScans > 0) statusClass = "success";
        else if (matchedCount > 0) statusClass = "already";

        renderMultiSlots(result.results, result.summary_message, statusClass);

        hintText.innerHTML = `<strong>${escapeHtml(result.summary_message)}</strong>`;

        if (newScans > 0) {
          playSound("success");
          fetchTodayStream();
        } else if (matchedCount > 0) {
          playSound("warning");
        } else {
          playSound("error");
        }

        if (result.voice_guidance) {
          speakVoice(result.voice_guidance, true);
        }

        showToast(result.summary_message, newScans > 0 ? "success" : (matchedCount > 0 ? "warning" : "error"));
      } else {
        // No faces detected or camera frame empty
        clearOverlay();
        const guideText = result.guidance_text || result.message || "No face detected in camera view.";
        hintText.innerHTML = `👀 <strong style="color: var(--accent-amber);">${escapeHtml(guideText)}</strong>`;
        
        if (!isAuto) {
          playSound("guide");
          speakVoice(guideText);
          showToast(guideText, "warning");
        }
      }
    } catch (err) {
      console.error("Scan error:", err);
      if (!isAuto) showToast("Network error during face scan.", "error");
    } finally {
      isScanning = false;
      scanLaser.classList.remove("scanning");
      if (!isAuto) {
        btnScanFace.disabled = false;
        btnScanFace.innerHTML = `
          <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/>
          </svg>
          Scan Face
        `;
      }
    }
  }

  // Update Result Card UI (backward compatible single result helper)
  function renderResult(data) {
    if (resultBanner) {
      resultBanner.className = `result-status-banner ${data.statusClass}`;
      resultBanner.textContent = data.bannerText;
    }
    if (resultName) resultName.textContent = data.studentName;
    if (resultEnrollment) resultEnrollment.textContent = data.enrollment;
    if (resultPhoto) resultPhoto.src = data.imageUrl;
    if (resultStatusBadge) resultStatusBadge.innerHTML = `<span class="badge ${data.badgeClass}">${data.badgeText}</span>`;
    if (resultDate) resultDate.textContent = data.date;
    if (resultTime) resultTime.textContent = data.time;
    if (resultConfidence) resultConfidence.textContent = data.confidence;
    if (resultAvatarRing) resultAvatarRing.className = data.avatarRingClass || "status-avatar-ring";
  }

  // Auto-Scan Toggle
  btnAutoScan.addEventListener("click", () => {
    toggleAutoScan(!isAutoScanEnabled);
  });

  function toggleAutoScan(enable) {
    isAutoScanEnabled = enable;
    if (isAutoScanEnabled) {
      btnAutoScan.classList.remove("btn-secondary");
      btnAutoScan.classList.add("btn-emerald");
      autoScanLabel.textContent = "Auto-Scan: ON (2.2s)";
      autoScanInterval = setInterval(() => {
        if (mediaStream && !isScanning) {
          performScan(true);
        }
      }, 2200);
      showToast("Auto-Scan mode enabled. Camera will scan continuously.", "success");
      speakVoice("Auto-scan enabled. Stand in front of camera.");
    } else {
      btnAutoScan.classList.remove("btn-emerald");
      btnAutoScan.classList.add("btn-secondary");
      autoScanLabel.textContent = "Auto-Scan: OFF";
      if (autoScanInterval) {
        clearInterval(autoScanInterval);
        autoScanInterval = null;
      }
    }
  }

  // Fetch Today's Live Attendance Feed
  async function fetchTodayStream() {
    try {
      const res = await fetch("/api/recent_scans");
      const data = await res.json();
      if (data.success && data.scans) {
        renderStreamTable(data.scans);
      }
    } catch (e) {
      console.warn("Could not fetch today's scan stream:", e);
    }
  }

  function renderStreamTable(scans) {
    if (!scans || scans.length === 0) {
      streamTbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: var(--text-dim); padding: 30px;">
            No face scans recorded yet today. Start the camera and scan to log attendance!
          </td>
        </tr>
      `;
      return;
    }

    streamTbody.innerHTML = scans.map(s => `
      <tr>
        <td>
          <div class="table-student-cell">
            <img src="${s.image_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}" alt="${s.name}" class="table-avatar">
            <div>
              <div class="table-student-name">${escapeHtml(s.name)}</div>
              <div class="table-student-roll">${escapeHtml(s.enrollment_number)}</div>
            </div>
          </div>
        </td>
        <td><span class="text-cyan fw-bold">${escapeHtml(s.enrollment_number)}</span></td>
        <td><span class="badge badge-done">✓ ${escapeHtml(s.status)}</span></td>
        <td>${escapeHtml(s.scan_time)}</td>
        <td><span class="text-emerald fw-bold">${s.confidence}%</span></td>
      </tr>
    `).join("");
  }

  btnRefreshStream.addEventListener("click", fetchTodayStream);

  // Toast Utility
  function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    
    let iconSvg = '';
    if (type === 'success') {
      iconSvg = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>';
    } else if (type === 'error') {
      iconSvg = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>';
    } else {
      iconSvg = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>';
    }

    toast.innerHTML = `
      <div class="toast-icon">
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
          ${iconSvg}
        </svg>
      </div>
      <div class="toast-msg">${escapeHtml(message)}</div>
    `;

    container.appendChild(toast);
    setTimeout(() => toast.classList.add("show"), 10);
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 300);
    }, 4500);
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  }

  // Initialize mirror view and detect connected camera devices on load
  applyMirrorState();
  updateCameraDeviceList(true);

  // Load initial today attendance stream
  fetchTodayStream();
});
