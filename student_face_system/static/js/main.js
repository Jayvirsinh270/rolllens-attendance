/**
 * Student Registration & Dashboard Main Logic
 */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("registration-form");
  const nameInput = document.getElementById("student-name");
  const enrollmentInput = document.getElementById("enrollment-number");
  const imageInput = document.getElementById("student-image");
  const dropzone = document.getElementById("image-dropzone");
  const previewBox = document.getElementById("preview-box");
  const previewImg = document.getElementById("preview-img");
  const previewFilename = document.getElementById("preview-filename");
  const previewFilesize = document.getElementById("preview-filesize");
  const btnClearImage = document.getElementById("btn-clear-image");
  const btnRegister = document.getElementById("btn-register");
  
  // Live Status Panel Elements
  const liveAvatar = document.getElementById("live-status-avatar");
  const liveAvatarRing = document.getElementById("status-avatar-ring");
  const liveStatusBadge = document.getElementById("live-scan-status");
  const liveStudentName = document.getElementById("live-student-name");
  const liveEnrollment = document.getElementById("live-enrollment-number");
  const liveScanDate = document.getElementById("live-scan-date");
  const liveScanTime = document.getElementById("live-scan-time");

  // Drag and Drop Handling
  ["dragenter", "dragover"].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove("dragover");
    });
  });

  dropzone.addEventListener("drop", (e) => {
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      imageInput.files = files;
      handleFileSelected(files[0]);
    }
  });

  imageInput.addEventListener("change", (e) => {
    if (imageInput.files && imageInput.files.length > 0) {
      handleFileSelected(imageInput.files[0]);
    }
  });

  function handleFileSelected(file) {
    if (!file.type.startsWith("image/")) {
      showToast("Please upload a valid image file (JPG, PNG, WEBP).", "error");
      imageInput.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast("File is too large. Maximum image size is 10 MB.", "warning");
      imageInput.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      previewImg.src = e.target.result;
      previewFilename.textContent = file.name;
      previewFilesize.textContent = formatBytes(file.size);
      dropzone.style.display = "none";
      previewBox.style.display = "flex";
    };
    reader.readAsDataURL(file);
  }

  btnClearImage.addEventListener("click", () => {
    imageInput.value = "";
    previewImg.src = "";
    dropzone.style.display = "block";
    previewBox.style.display = "none";
  });

  // Client-Side Validation & Form Submission
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = nameInput.value.trim();
    const enrollment = enrollmentInput.value.trim();
    const file = imageInput.files[0];

    // Client-side validation
    if (!name) {
      showToast("Student name cannot be empty.", "error");
      nameInput.focus();
      return;
    }

    if (!enrollment) {
      showToast("Enrollment number cannot be empty.", "error");
      enrollmentInput.focus();
      return;
    }

    if (!file) {
      showToast("Please select a student profile image.", "error");
      return;
    }

    // Set UI loading state
    const originalBtnHtml = btnRegister.innerHTML;
    btnRegister.disabled = true;
    btnRegister.innerHTML = `
      <div class="spinner"></div>
      <span>Extracting Face Biometrics...</span>
    `;

    const formData = new FormData();
    formData.append("name", name);
    formData.append("enrollment_number", enrollment);
    formData.append("image", file);

    try {
      const response = await fetch("/register", {
        method: "POST",
        body: formData
      });

      const result = await response.json();

      if (response.ok && result.success) {
        showToast(result.message || "Student registered successfully!", "success");
        
        // Update Live Status Panel immediately
        updateStatusPanel({
          name: result.name,
          enrollment_number: result.enrollment_number,
          image_url: result.image_url,
          face_scan_status: "NOT SCANNED",
          last_scan_date: "Pending Scan",
          last_scan_time: "--"
        });

        // Reset form
        form.reset();
        previewImg.src = "";
        dropzone.style.display = "block";
        previewBox.style.display = "none";

        // Refresh stats
        refreshStats();
      } else {
        showToast(result.message || "Registration failed. Please check the image and details.", "error");
      }
    } catch (err) {
      console.error("Registration error:", err);
      showToast("Server connection error. Please make sure the Flask backend is running.", "error");
    } finally {
      btnRegister.disabled = false;
      btnRegister.innerHTML = originalBtnHtml;
    }
  });

  // Update Status Panel UI
  function updateStatusPanel(student) {
    if (!student) return;

    liveStudentName.textContent = student.name;
    liveEnrollment.textContent = student.enrollment_number;
    liveScanDate.textContent = student.last_scan_date || "--";
    liveScanTime.textContent = student.last_scan_time || "--";

    if (student.image_url) {
      liveAvatar.src = student.image_url;
    }

    if (student.face_scan_status === "DONE") {
      liveAvatarRing.classList.add("active-done");
      liveStatusBadge.innerHTML = '<span class="badge badge-done">✓ DONE</span>';
    } else {
      liveAvatarRing.classList.remove("active-done");
      liveStatusBadge.innerHTML = '<span class="badge badge-not-scanned">NOT SCANNED</span>';
    }
  }

  // Fetch and update dashboard metrics
  async function refreshStats() {
    try {
      const res = await fetch("/api/stats");
      const data = await res.json();
      if (data.success) {
        document.getElementById("stat-total").textContent = data.stats.total_students;
        document.getElementById("stat-scanned").textContent = data.stats.scanned_today;
        document.getElementById("stat-pending").textContent = data.stats.pending_today;
        document.getElementById("stat-total-entries").textContent = data.stats.total_entries;
      }
    } catch (e) {
      console.warn("Could not refresh stats:", e);
    }
  }

  // Toast Notification Helper
  window.showToast = function(message, type = "success") {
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
  };

  function formatBytes(bytes, decimals = 1) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  }

  // Initial stats sync
  refreshStats();
});
