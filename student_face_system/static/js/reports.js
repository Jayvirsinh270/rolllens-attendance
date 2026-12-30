/**
 * Attendance Reports & Audit Engine — FaceGuard AI
 */

document.addEventListener("DOMContentLoaded", () => {
  const methodSelect = document.getElementById("filter-method");
  const dateInput = document.getElementById("filter-date");
  const classSelect = document.getElementById("filter-class");
  const subjectSelect = document.getElementById("filter-subject");
  const statusSelect = document.getElementById("filter-status");
  const teacherSelect = document.getElementById("filter-teacher");
  const searchInput = document.getElementById("filter-search");
  const btnClearFilters = document.getElementById("btn-clear-filters");
  const btnRefreshReport = document.getElementById("btn-refresh-report");
  const btnExportCsv = document.getElementById("btn-export-csv");
  const btnPrintReport = document.getElementById("btn-print-report");

  const reportTbody = document.getElementById("report-tbody");
  const reportCount = document.getElementById("report-count");

  // Top stats counters
  const statNonFace = document.getElementById("stat-total-non-face");
  const statQr = document.getElementById("stat-qr");
  const statManual = document.getElementById("stat-manual");
  const statFace = document.getElementById("stat-face-entries");

  // Quick method pills
  const pillButtons = document.querySelectorAll("#method-pills button");

  let searchDebounceTimer = null;

  // Initial fetch
  fetchReports();

  // Filter change event listeners
  [methodSelect, dateInput, classSelect, subjectSelect, statusSelect, teacherSelect].forEach(el => {
    if (el) {
      el.addEventListener("change", () => {
        syncPills(methodSelect.value);
        fetchReports();
      });
    }
  });

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(fetchReports, 300);
    });
  }

  // Quick method pills click handler
  pillButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const method = btn.getAttribute("data-method");
      methodSelect.value = method;
      syncPills(method);
      fetchReports();
    });
  });

  function syncPills(activeMethod) {
    pillButtons.forEach(btn => {
      if (btn.getAttribute("data-method") === activeMethod) {
        btn.classList.add("active-pill");
        btn.classList.remove("btn-secondary");
        btn.classList.add("btn-primary");
      } else {
        btn.classList.remove("active-pill");
        btn.classList.remove("btn-primary");
        btn.classList.add("btn-secondary");
      }
    });
  }

  // Clear filters
  if (btnClearFilters) {
    btnClearFilters.addEventListener("click", () => {
      methodSelect.value = "face_only";
      if (dateInput) dateInput.value = "";
      if (classSelect) classSelect.value = "";
      if (subjectSelect) subjectSelect.value = "";
      if (statusSelect) statusSelect.value = "";
      if (teacherSelect) teacherSelect.value = "";
      if (searchInput) searchInput.value = "";
      syncPills("face_only");
      fetchReports();
    });
  }

  if (btnRefreshReport) {
    btnRefreshReport.addEventListener("click", fetchReports);
  }

  // Export to CSV
  if (btnExportCsv) {
    btnExportCsv.addEventListener("click", () => {
      const params = buildQueryParams();
      const exportUrl = `/api/reports/export?${params.toString()}`;
      window.location.href = exportUrl;
    });
  }

  // Print Report
  if (btnPrintReport) {
    btnPrintReport.addEventListener("click", () => {
      window.print();
    });
  }

  function buildQueryParams() {
    const params = new URLSearchParams();
    if (methodSelect.value) params.append("method", methodSelect.value);
    if (dateInput && dateInput.value) params.append("date", dateInput.value);
    if (classSelect && classSelect.value) params.append("class_id", classSelect.value);
    if (subjectSelect && subjectSelect.value) params.append("subject_id", subjectSelect.value);
    if (statusSelect && statusSelect.value) params.append("status", statusSelect.value);
    if (teacherSelect && teacherSelect.value) params.append("teacher_id", teacherSelect.value);
    if (searchInput && searchInput.value.trim()) params.append("search", searchInput.value.trim());
    return params;
  }

  async function fetchReports() {
    reportTbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: var(--text-dim); padding: 40px;">
          <div class="spinner" style="margin: 0 auto 10px auto;"></div>
          Fetching attendance records...
        </td>
      </tr>
    `;

    try {
      const params = buildQueryParams();
      const res = await fetch(`/api/reports?${params.toString()}`);
      const data = await res.json();

      if (data.success) {
        renderTable(data.records || []);
        reportCount.textContent = data.count || 0;

        // Update top stats if provided
        if (data.stats) {
          if (statNonFace) statNonFace.textContent = data.stats.total_non_face;
          if (statQr) statQr.textContent = data.stats.total_qr_entries;
          if (statManual) statManual.textContent = data.stats.total_manual_entries;
          if (statFace) statFace.textContent = data.stats.total_face_entries;
        }
      } else {
        reportTbody.innerHTML = `
          <tr>
            <td colspan="7" style="text-align: center; color: var(--accent-rose); padding: 30px;">
              Failed to load reports: ${escapeHtml(data.message || 'Server error')}
            </td>
          </tr>
        `;
      }
    } catch (err) {
      console.error("Fetch report error:", err);
      reportTbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; color: var(--accent-rose); padding: 30px;">
            Connection error while fetching attendance reports.
          </td>
        </tr>
      `;
    }
  }

  function renderTable(records) {
    if (!records || records.length === 0) {
      reportTbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; color: var(--text-dim); padding: 40px;">
            <svg width="40" height="40" fill="none" stroke="currentColor" viewBox="0 0 24 24" style="margin: 0 auto 12px auto; display: block; opacity: 0.5;">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
            </svg>
            No matching attendance records found for the selected criteria.
          </td>
        </tr>
      `;
      return;
    }

    reportTbody.innerHTML = records.map(r => {
      // Method Badge Styling
      let methodBadgeClass = "badge-processing";
      let methodIcon = "📝";
      let methodLabel = r.method_label || r.method_type;

      if (r.method_type === "QR_CODE") {
        methodBadgeClass = "badge-qr";
        methodIcon = "📱";
      } else if (r.method_type === "MANUAL") {
        methodBadgeClass = "badge-manual";
        methodIcon = "📝";
      } else if (r.method_type === "FACE_SCAN") {
        methodBadgeClass = "badge-done";
        methodIcon = "📸";
        if (r.confidence && r.confidence > 0 && !methodLabel.includes("%")) {
          const confVal = r.confidence > 1 ? r.confidence : r.confidence * 100;
          const confPct = Math.round(confVal);
          methodLabel = `📸 Face Biometrics (${confPct}%)`;
        }
      } else if (r.method_type === "UNSCANNED") {
        methodBadgeClass = "badge-not-scanned";
        methodIcon = "⚠️";
      }

      // Status Badge Styling
      let statusBadgeClass = "badge-done";
      let statusIcon = "✓";
      let statusText = r.status || "Present";
      const statusLower = (r.status || "").toLowerCase();

      if (statusLower === "absent") {
        statusBadgeClass = "badge-unknown";
        statusIcon = "✕";
      } else if (statusLower === "late" || statusLower === "pending") {
        statusBadgeClass = "badge-already-scanned";
        statusIcon = "⏰";
      } else if (statusLower === "done") {
        statusBadgeClass = "badge-done";
        statusIcon = "✓";
        statusText = "Verified";
      }

      const className = r.class_name ? `${escapeHtml(r.class_name)} (${escapeHtml(r.section || 'A')})` : "--";
      const subjectName = r.subject_name ? `${escapeHtml(r.subject_name)}` : "--";
      const teacherName = r.teacher_name ? `${escapeHtml(r.teacher_name)}` : "Teacher / Portal";

      const isUnscanned = r.method_type === "UNSCANNED";
      const actionHtml = isUnscanned 
        ? `<span style="color: var(--text-dim); font-size: 0.8rem;">--</span>`
        : `
          <button type="button" class="btn-delete-report" data-record-id="${r.record_id}" data-method-type="${r.method_type}" data-student-name="${escapeHtml(r.student_name)}" title="Delete Attendance Record" style="padding: 5px 10px; font-size: 0.75rem; border-radius: 6px; background: rgba(244, 63, 94, 0.12); color: #fb7185; border: 1px solid rgba(244, 63, 94, 0.28); cursor: pointer; display: inline-flex; align-items: center; gap: 4px; transition: all 0.2s ease;">
            <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
            </svg>
            Delete
          </button>
        `;

      return `
        <tr>
          <td>
            <div class="table-student-cell">
              <img src="${r.image_url}" alt="${escapeHtml(r.student_name)}" class="table-avatar">
              <div>
                <div class="table-student-name">${escapeHtml(r.student_name)}</div>
                <div class="table-student-roll">${escapeHtml(r.enrollment_number)}</div>
              </div>
            </div>
          </td>
          <td>${className}</td>
          <td><span class="text-main fw-bold">${subjectName}</span></td>
          <td>
            <div style="font-weight: 600;">${escapeHtml(r.attendance_date)}</div>
            <div style="font-size: 0.78rem; color: var(--text-dim);">${escapeHtml(r.attendance_time)}</div>
          </td>
          <td>
            <span class="badge ${methodBadgeClass}">
              ${escapeHtml(methodLabel)}
            </span>
          </td>
          <td>
            <span class="badge ${statusBadgeClass}">
              ${statusIcon} ${escapeHtml(statusText)}
            </span>
          </td>
          <td><span style="color: var(--text-muted); font-size: 0.88rem;">${escapeHtml(teacherName)}</span></td>
          <td style="text-align: center;">${actionHtml}</td>
        </tr>
      `;
    }).join("");
  }

  // Delegated event listener for delete buttons
  if (reportTbody) {
    reportTbody.addEventListener("click", async (e) => {
      const btn = e.target.closest(".btn-delete-report");
      if (!btn) return;

      const recordId = btn.getAttribute("data-record-id");
      const methodType = btn.getAttribute("data-method-type") || "FACE_SCAN";
      const studentName = btn.getAttribute("data-student-name") || "Student";

      if (!confirm(`Are you sure you want to delete the attendance record for "${studentName}"?`)) {
        return;
      }

      btn.disabled = true;
      btn.innerHTML = `<span style="font-size: 0.75rem;">Deleting...</span>`;

      try {
        const res = await fetch("/api/reports/delete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            record_id: recordId,
            method_type: methodType
          })
        });

        const data = await res.json();
        if (data.success) {
          fetchReports();
        } else {
          alert("Delete failed: " + (data.message || "Unknown error"));
          btn.disabled = false;
          btn.innerHTML = `Delete`;
        }
      } catch (err) {
        console.error("Delete request error:", err);
        alert("Failed to delete attendance record due to network error.");
        btn.disabled = false;
        btn.innerHTML = `Delete`;
      }
    });
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  }
});
