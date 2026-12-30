// RollLens — Enhanced Educational Multi-Portal Controller

const state = {
    token: localStorage.getItem('tm_token') || null,
    user: JSON.parse(localStorage.getItem('tm_user') || 'null'),
    classes: [],
    subjects: [],
    students: [],
    allStudentsCache: [],
    usersCache: [],
    deptsCache: [],
    parentsCache: [],
    remarksCache: [],
    sentNoticesCache: [],
    selectedMasterClassId: '',
    commsFeedMode: 'remarks',
    activeClassId: localStorage.getItem('tm_active_class_id') || '',
    rosterMode: 'directory',
    studentPage: 1,
    studentPageSize: 25,
    faceFilter: 'all',
    manualStudents: [],
    manualStatusMap: {},
    manualPrevSnapshot: null,
    reportRows: [],
    reportPage: 1,
    reportPageSize: 25,
    detentionCache: [],
    leavesCache: [],
    leaveFilter: 'Pending',
    trendMode: 'count',
    lastAnalytics: null,
    studentHistoryCache: [],
    studentHistoryFilter: 'All',
    studentNotificationsCache: [],
    parentLeavesCache: [],
    parentChildId: null,
    timetableItems: [],
    studentTimetableItems: [],
    studentStats: { present_count: 0, total_count: 0, attendance_pct: 0 },
    cameraStream: null,
    facingMode: 'environment',
    ws: null,
    charts: { trend: null, status: null, classRate: null, adminClassRate: null },
    parentData: null,
    parentChildIdx: 0,
    parentCalYear: new Date().getFullYear(),
    parentCalMonth: new Date().getMonth() + 1,
    lang: localStorage.getItem('tm_lang') || 'en',
};

const I18N = {
    en: {
        'admin-dashboard': 'Campus Overview',
        dashboard: 'Dashboard', 'attendance-hub': 'Take Attendance', 'academics-hub': 'Students & Classes',
        'reports-hub': 'Reports & Leaves', 'comms-hub': 'Notices & Remarks',
        'student-home': 'My Attendance', 'student-timetable': 'Class Timetable',
        'student-leaves': 'Leave Applications', 'parent-home': 'Child Attendance',
        'sub:comm-admin': 'Faculty & Parents', 'sub:acad-classes': 'Depts & Classes',
        'sub:acad-students': 'Students & Faces', 'sub:rep-detention': 'Detention (<75%)',
        'sub:rep-records': 'Reports & Leaves', 'sub:comm-remarks': 'Campus Notices',
    },
    hi: {
        'admin-dashboard': 'कैंपस अवलोकन',
        dashboard: 'डैशबोर्ड', 'attendance-hub': 'उपस्थिति लें', 'academics-hub': 'छात्र और कक्षाएं',
        'reports-hub': 'रिपोर्ट और अवकाश', 'comms-hub': 'सूचनाएं और टिप्पणियां',
        'student-home': 'मेरी उपस्थिति', 'student-timetable': 'कक्षा समय-सारणी',
        'student-leaves': 'अवकाश आवेदन', 'parent-home': 'बच्चे की उपस्थिति',
        'sub:comm-admin': 'शिक्षक और अभिभावक', 'sub:acad-classes': 'विभाग और कक्षाएं',
        'sub:acad-students': 'छात्र और फेस डेटा', 'sub:rep-detention': 'डिटेंशन (<75%)',
        'sub:rep-records': 'रिपोर्ट और अवकाश', 'sub:comm-remarks': 'कैंपस सूचनाएं',
    },
    gu: {
        'admin-dashboard': 'કેમ્પસ વિહંગાવલોકન',
        dashboard: 'ડેશબોર્ડ', 'attendance-hub': 'હાજરી લો', 'academics-hub': 'વિદ્યાર્થીઓ અને વર્ગો',
        'reports-hub': 'રિપોર્ટ અને રજા', 'comms-hub': 'સૂચનાઓ અને ટિપ્પણી',
        'student-home': 'મારી હાજરી', 'student-timetable': 'વર્ગ સમયપત્રક',
        'student-leaves': 'રજા અરજીઓ', 'parent-home': 'બાળકની હાજરી',
        'sub:comm-admin': 'શિક્ષકો અને વાલીઓ', 'sub:acad-classes': 'વિભાગ અને વર્ગો',
        'sub:acad-students': 'વિદ્યાર્થીઓ અને ફેસ', 'sub:rep-detention': 'ડિટેન્શન (<75%)',
        'sub:rep-records': 'રિપોર્ટ અને રજા', 'sub:comm-remarks': 'કેમ્પસ સૂચનાઓ',
    },
};

const VIEW_TITLES = {
    'admin-dashboard': 'Campus Overview',
    dashboard: 'Dashboard',
    'attendance-hub': 'Take Attendance',
    'academics-hub': 'Students & Classes',
    'reports-hub': 'Reports & Leaves',
    'comms-hub': 'Notices & Remarks',
    'student-home': 'My Attendance',
    'student-timetable': 'Class Timetable',
    'student-leaves': 'Leave Applications',
    'parent-home': 'Child Attendance',
};

const SPOTLIGHTS = {
    teacher: {
        title: 'Teacher Workspace',
        desc: 'Mark an entire classroom in seconds with AI Multi-Face Recognition, fall back to bulk manual roll call, manage leave requests, and publish class notices.',
        bullets: [
            'Upload photo, live webcam, or RTSP CCTV classroom scan',
            'Voice confirmation & animated bounding-box preview',
            'Bulk Mark-All Present/Absent in Manual Roll Call',
            'Student Quick-View with instant marking & remarks',
        ],
        email: 'rajesh.sharma@techmanjari.edu', pass: 'teacher123',
        badge: 'DEMO TEACHER', badgeCls: 'badge-contrast-primary',
        metrics: [['38 / 40', 'Avg Scan Present'], ['< 3ms', 'Match Speed'], ['CSV + Print', 'Audit Exports']],
    },
    admin: {
        title: 'Administrator Console',
        desc: 'Oversee campus-wide attendance trends, manage faculty and parent accounts, link guardians to students, configure departments, and track detention risks.',
        bullets: [
            'Full Faculty, Admin & Parent account management',
            'Link parents to one or multiple enrolled students',
            'Department, class, subject & timetable setup',
            'Instant <75% detention list with recovery tracking',
        ],
        email: 'admin@techmanjari.edu', pass: 'admin123',
        badge: 'DEMO ADMIN', badgeCls: 'badge-contrast-danger',
        metrics: [['14-Day', 'Trend Analytics'], ['100%', 'Role Scoped'], ['Live', 'WebSocket Sync']],
    },
    student: {
        title: 'Student Self-Service Portal',
        desc: 'Check live attendance percentages by subject, simulate upcoming classes with the 75% Attendance Predictor, browse your weekly grid, and submit leave requests.',
        bullets: [
            'Interactive 75% Attendance "What-If" Predictor slider',
            'Visual Monday–Saturday class timetable grid',
            'Subject-wise progress bars & today’s lecture list',
            'Online leave application & status tracking',
        ],
        email: 'CS501A001', pass: 'student123',
        badge: 'DEMO STUDENT', badgeCls: 'badge-contrast-success',
        metrics: [['75%', 'Goal Tracker'], ['6-Day', 'Visual Grid'], ['Online', 'Leave Requests']],
    },
    parent: {
        title: 'Parent & Guardian Portal',
        desc: 'Stay informed about your child’s daily attendance with a color-coded monthly calendar, read faculty remarks, receive notices, and submit leaves directly.',
        bullets: [
            'Switch smoothly between multiple linked children',
            'Monthly attendance calendar with day-count summary',
            'Unread notices bar with one-click Mark All Read',
            'Submit leave requests straight to faculty',
        ],
        email: 'parent@techmanjari.edu', pass: 'parent123',
        badge: 'DEMO PARENT', badgeCls: 'badge-contrast-warning',
        metrics: [['Monthly', 'Calendar View'], ['Direct', 'Leave Forms'], ['Live', 'Faculty Remarks']],
    },
};

const ACADEMIC_MILESTONES = [
    { day: '24', mon: 'DEC', title: 'Attendance Audit #1', sub: 'Mid-semester 75% eligibility check' },
    { day: '05', mon: 'JAN', title: 'Mid-Sem Examinations', sub: 'Timetable published in Student Portal' },
    { day: '18', mon: 'JAN', title: 'Practical Submissions', sub: 'Lab journals & project review' },
    { day: '02', mon: 'FEB', title: 'Parent-Faculty Meet', sub: 'Progress & attendance briefing' },
];

// ── Theme (Light / Dark Mode), Sidebar Rail, Greeting & Badges ─────────────
function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem('tm_theme', t);
    document.querySelectorAll('.theme-toggle-icon').forEach(icon => {
        icon.className = t === 'dark' ? 'fas fa-sun theme-toggle-icon' : 'fas fa-moon theme-toggle-icon';
    });
    if (typeof Chart !== 'undefined') {
        Chart.defaults.color = t === 'dark' ? '#cbd5e1' : '#475569';
        Chart.defaults.borderColor = t === 'dark' ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)';
    }
}

function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    if (state.token) {
        if (state.user?.role === 'admin') {
            const admView = document.getElementById('view-admin-dashboard');
            if (admView && !admView.classList.contains('d-none')) loadAdminDashboard();
        } else if (state.user?.role === 'teacher') {
            loadAnalyticsCharts();
        }
    }
    showToast(next === 'dark' ? 'Dark mode enabled' : 'Light mode enabled', 'info');
}

function toggleSidebarCollapse() {
    const collapsed = document.body.classList.toggle('sidebar-collapsed');
    localStorage.setItem('tm_sidebar_collapsed', collapsed ? '1' : '0');
}

function getTimeGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
}

function renderMobileBottomNav(role) {
    const nav = document.getElementById('mobileBottomNav');
    if (!nav) return;
    let items = [];
    if (role === 'admin') {
        items = [
            { view: 'admin-dashboard', icon: 'fa-gauge-high', label: 'Overview' },
            { view: 'comms-hub', subtab: 'comm-admin', icon: 'fa-users-cog', label: 'Faculty' },
            { view: 'reports-hub', subtab: 'rep-detention', icon: 'fa-triangle-exclamation', label: 'Detention' },
            { view: 'attendance-hub', icon: 'fa-camera', label: 'Scan' },
        ];
    } else if (role === 'teacher') {
        items = [
            { view: 'dashboard', icon: 'fa-house', label: 'Home' },
            { view: 'attendance-hub', icon: 'fa-camera', label: 'Scan' },
            { view: 'academics-hub', subtab: 'acad-students', icon: 'fa-user-graduate', label: 'Students' },
            { view: 'reports-hub', subtab: 'rep-records', icon: 'fa-chart-bar', label: 'Reports' },
        ];
    } else if (role === 'student') {
        items = [
            { view: 'student-home', icon: 'fa-house', label: 'Home' },
            { view: 'student-timetable', icon: 'fa-calendar-days', label: 'Timetable' },
            { view: 'student-leaves', icon: 'fa-calendar-plus', label: 'Leaves' },
        ];
    } else {
        nav.classList.remove('visible');
        nav.innerHTML = '';
        return;
    }
    nav.innerHTML = items.map(it => `
        <button type="button" data-mbn-view="${it.view}" onclick="${it.subtab ? `openHubSubtab('${it.view}','${it.subtab}')` : `switchView('${it.view}')`}">
            <i class="fas ${it.icon}"></i>
            <span>${it.label}</span>
        </button>
    `).join('');
    nav.classList.add('visible');
}

// ── Phase 1 & 2 Shared Utilities ────────────────────────────────────────────
function getLocalISODate(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function getInitials(name, fallback = 'TM') {
    const cleaned = String(name || '')
        .replace(/^(dr|prof|mr|mrs|ms|shri|smt)\.?\s+/i, '')
        .trim();
    if (!cleaned) return fallback;
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
}

function formatTime12h(raw) {
    if (!raw) return '-';
    const match = String(raw).match(/^(\d{1,2}):(\d{2})/);
    if (!match) return String(raw);
    let h = parseInt(match[1], 10);
    const min = match[2];
    const suffix = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${min} ${suffix}`;
}

function humanFaceStatus(raw) {
    const s = String(raw || '').toUpperCase();
    if (s === 'SCANNED' || s === 'DONE') return 'Face Ready';
    return 'Photo Pending';
}

function togglePasswordVisibility(inputId, btnEl) {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    if (btnEl) {
        const icon = btnEl.querySelector('i');
        if (icon) icon.className = show ? 'fas fa-eye-slash' : 'fas fa-eye';
        btnEl.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    }
}

function confirmDialog({ title = 'Confirm Action', message = 'Are you sure?', confirmLabel = 'Confirm', cancelLabel = 'Cancel', variant = 'danger' } = {}) {
    return new Promise((resolve) => {
        const modalEl = document.getElementById('confirmActionModal');
        if (!modalEl) {
            resolve(window.confirm(message));
            return;
        }
        const titleEl = document.getElementById('confirmModalTitle');
        const bodyEl = document.getElementById('confirmModalBody');
        const okBtn = document.getElementById('confirmModalOk');
        const cancelBtn = document.getElementById('confirmModalCancel');
        titleEl.textContent = title;
        bodyEl.textContent = message;
        okBtn.textContent = confirmLabel;
        cancelBtn.textContent = cancelLabel;
        okBtn.className = `btn btn-sm rounded-pill px-3 fw-semibold btn-${variant}`;

        let settled = false;
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);

        const finish = (val) => {
            if (settled) return;
            settled = true;
            okBtn.removeEventListener('click', onOk);
            modalEl.removeEventListener('hidden.bs.modal', onHidden);
            resolve(val);
        };
        const onOk = () => { finish(true); modal.hide(); };
        const onHidden = () => finish(false);

        okBtn.addEventListener('click', onOk);
        modalEl.addEventListener('hidden.bs.modal', onHidden);
        modal.show();
    });
}

function renderRowActionsMenu(items) {
    const valid = (items || []).filter(Boolean);
    if (!valid.length) return '';
    const rows = valid.map(it => {
        if (it === 'divider') return '<li><hr class="dropdown-divider my-1"></li>';
        const cls = it.danger ? 'dropdown-item text-danger' : 'dropdown-item';
        const icCls = it.iconCls || (it.danger ? 'text-danger' : 'text-muted');
        return `<li><button type="button" class="${cls}" onclick="${it.onclick}"><i class="fas ${it.icon} ${icCls}"></i><span>${escapeHtml(it.label)}</span></button></li>`;
    }).join('');
    return `<div class="dropdown d-inline-block">
        <button type="button" class="row-menu-btn" data-bs-toggle="dropdown" data-bs-boundary="window" data-bs-popper-config='{"strategy":"fixed"}' aria-expanded="false" aria-label="Row actions" title="Actions">
            <i class="fas fa-ellipsis-vertical"></i>
        </button>
        <ul class="dropdown-menu dropdown-menu-end row-actions-menu">${rows}</ul>
    </div>`;
}

function renderEmptyState(icon, title, subtitle = '') {
    return `<div class="tm-empty-state"><i class="fas ${icon}"></i><div class="tm-empty-title">${escapeHtml(title)}</div>${subtitle ? `<div class="tm-empty-sub">${escapeHtml(subtitle)}</div>` : ''}</div>`;
}

function renderErrorState(message, retryExpr = '') {
    return `<div class="tm-empty-state text-danger"><i class="fas fa-circle-exclamation text-danger" style="opacity:.75;"></i><div class="tm-empty-title text-danger">${escapeHtml(message)}</div>${retryExpr ? `<button type="button" class="btn btn-sm btn-outline-danger rounded-pill mt-2" onclick="${retryExpr}"><i class="fas fa-rotate me-1"></i>Retry</button>` : ''}</div>`;
}

// ── Utilities & Accessible Status Badges (WCAG icon + text) ─────────────────
function statusBadge(status) {
    const raw = String(status || '-');
    const lower = raw.toLowerCase();
    let label = raw;
    let cls = 'bg-light text-dark';
    let icon = 'fa-circle-info';
    if (lower === 'scanned' || lower === 'done') {
        label = 'Face Ready'; cls = 'badge-contrast-success'; icon = 'fa-circle-check';
    } else if (lower === 'not scanned' || lower === 'not_scanned') {
        label = 'Photo Pending'; cls = 'badge-contrast-warning'; icon = 'fa-clock';
    } else if (lower === 'present' || lower === 'approved') {
        cls = 'badge-contrast-success'; icon = 'fa-circle-check';
    } else if (lower === 'absent' || lower === 'rejected') {
        cls = 'badge-contrast-danger'; icon = 'fa-circle-xmark';
    } else if (lower === 'late' || lower === 'pending') {
        cls = 'badge-contrast-warning'; icon = 'fa-clock';
    } else if (lower === 'excused') {
        cls = 'badge-contrast-info'; icon = 'fa-file-circle-check';
    }
    return `<span class="badge tm-badge ${cls}"><i class="fas ${icon}"></i>${escapeHtml(label)}</span>`;
}

function showSpotlight(role, btnEl) {
    document.querySelectorAll('.spotlight-tab').forEach(b => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    const item = SPOTLIGHTS[role] || SPOTLIGHTS.teacher;
    const container = document.getElementById('spotlightContent');
    if (!container) return;
    container.innerHTML = `
        <div class="col-lg-7">
            <span class="badge ${item.badgeCls} rounded-pill px-3 py-1 mb-2">${item.badge}</span>
            <h4 class="fw-bold font-serif mb-2 brand-heading">${escapeHtml(item.title)}</h4>
            <p class="text-muted mb-3">${escapeHtml(item.desc)}</p>
            <ul class="list-unstyled d-flex flex-column gap-2 mb-4">
                ${item.bullets.map(b => `<li class="small d-flex align-items-start gap-2"><i class="fas fa-circle-check text-success mt-1"></i><span>${escapeHtml(b)}</span></li>`).join('')}
            </ul>
            <button type="button" class="btn btn-brand-primary rounded-pill px-4 fw-semibold" onclick="openLoginModal('${item.email}','${item.pass}')">
                <i class="fas fa-arrow-right-to-bracket me-2"></i>Try ${escapeHtml(role.charAt(0).toUpperCase() + role.slice(1))} Demo
            </button>
        </div>
        <div class="col-lg-5">
            <div class="p-4 rounded-4 border" style="background:var(--bg-ivory);">
                <div class="fw-semibold text-muted mb-3" style="font-size:13.5px;">Key Highlights</div>
                <div class="row g-2">
                    ${item.metrics.map(m => `<div class="col-4"><div class="bg-white border rounded-3 p-3 text-center h-100"><div class="fw-bold text-primary small">${escapeHtml(m[0])}</div><div class="text-muted" style="font-size:13px;">${escapeHtml(m[1])}</div></div></div>`).join('')}
                </div>
                <div class="mt-3 p-3 rounded-3 bg-white border small">
                    <div class="fw-semibold text-muted mb-1">Demo Credentials</div>
                    <div class="d-flex flex-wrap align-items-center gap-1"><span class="code-pill">${escapeHtml(item.email)}</span><span>/</span><span class="code-pill">${escapeHtml(item.pass)}</span></div>
                </div>
            </div>
        </div>`;
}

function renderAcademicMilestones() {
    const html = ACADEMIC_MILESTONES.map(m => `
        <div class="milestone-row">
            <div class="milestone-date-box">
                <div class="m-day">${escapeHtml(m.day)}</div>
                <div class="m-mon">${escapeHtml(m.mon)}</div>
            </div>
            <div>
                <div class="fw-bold small">${escapeHtml(m.title)}</div>
                <div class="text-muted" style="font-size:11.5px;">${escapeHtml(m.sub)}</div>
            </div>
        </div>
    `).join('');
    ['academicMilestonesList', 'adminAcademicMilestonesList'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = html;
    });
}

const I18N_UI = {
    en: {
        'brand.sub': 'Smart Campus Portal',
        'nav.how': 'How It Works', 'nav.features': 'Features', 'nav.portals': 'Portals',
        'nav.security': 'Security', 'nav.faq': 'FAQ', 'nav.signin': 'Sign In',
        'hero.kicker': 'Academic Session 2026–27 · On-Prem AI Attendance',
        'hero.title': 'One Classroom Photo.<br><span class="hero-title-accent">Entire Class Marked.</span>',
        'hero.lead': 'Capture a single photo to recognize 20–50+ students in milliseconds with YuNet + SFace — synced live with Teachers, Admins, Students & Parents.',
        'hero.ctaPrimary': 'Sign In to Portal', 'hero.ctaSecondary': 'Try 4 Role Demos',
        'hero.m1': 'Faces Per Photo', 'hero.m2': 'Vector Match Speed', 'hero.m3': 'Role Portals', 'hero.m4': 'On-Prem Data',
        'hero.previewLive': 'SAMPLE SCAN', 'hero.p1': 'Faces Matched', 'hero.p2': 'Sample Rate', 'hero.p3': 'Manual Check',
        'trust.t1': 'Real-Time Sync', 'trust.s1': 'Live WebSocket updates',
        'trust.t2': 'Proxy-Proof', 'trust.s2': '128-d biometric vectors',
        'trust.t3': '75% Early Alerts', 'trust.s3': 'Detention recovery math',
        'trust.t4': 'Audit Reports', 'trust.s4': 'Filtered CSV & print',
        'how.title': 'How RollLens Works',
        'how.sub': 'Students simply sit in class — no phone queues, no QR scanning lines, no roll-call delays.',
        'how.s1t': 'First, Capture or Upload', 'how.s1d': 'Take one classroom photo with your phone, laptop webcam, or RTSP CCTV stream directly inside the faculty workspace.',
        'how.s2t': 'Then, AI Matches Every Face', 'how.s2d': 'YuNet + SFace compares 128-d face vectors strictly against the selected class roster in milliseconds — zero cloud calls.',
        'how.s3t': 'Finally, Sync All 4 Portals', 'how.s3d': 'Attendance saves to PostgreSQL and updates Teacher, Admin, Student, and Parent dashboards instantly with optional voice feedback.',
        'feat.a.title': 'Built for the Real 60-Second Lecture Start',
        'feat.a.desc': 'Run an AI photo scan from your phone or webcam, preview auto-saved matches, and handle any unmatched seat in Manual Roll Call with single-save Bulk & Undo controls.',
        'feat.a.b1': 'Phone capture, webcam, drag-and-drop & RTSP CCTV',
        'feat.a.b2': 'Pre-filled Manual Roll Call with instant Undo',
        'feat.a.b3': 'One-click review for unmatched faces',
        'feat.b.title': 'Proactive 75% Tracking for Students & Parents',
        'feat.b.desc': 'No more end-of-semester surprises. Students simulate upcoming classes with a live slider, while parents inspect clickable monthly calendars and submit leaves online.',
        'feat.b.b1': 'Exact "classes needed to reach 75%" recovery math',
        'feat.b.b2': 'Clickable monthly calendar with subject-level details',
        'feat.b.b3': 'Multi-child switching & tracked leave history',
        'cap.t1': 'Conflict-Checked Timetable', 'cap.d1': 'Visual Mon–Sat schedule grid with room overlap checks and 12-hour times.',
        'cap.t2': 'Tracked Leaves & Notices', 'cap.d2': 'Parents & students submit leaves online; faculty approve with remarks.',
        'cap.t3': 'EN · हिन्दी · ગુજરાતી & CSV', 'cap.d3': 'Multilingual interface plus audit-ready filtered CSV and print exports.',
        'portals.title': 'Explore All 4 Portals',
        'portals.sub': 'Preview each workspace below or click any demo credential to sign in immediately.',
        'role.teacher': 'Teacher', 'role.admin': 'Admin', 'role.student': 'Student', 'role.parent': 'Parent',
        'sec.title': 'Privacy-First Campus Architecture',
        'sec.sub': 'Student biometric data stays strictly inside your institution’s own server. No third-party face APIs, no external cloud processing.',
        'sec.t1': 'On-Prem PostgreSQL', 'sec.d1': 'All student records, logs, and attendance histories remain on your campus database.',
        'sec.t2': '128-d Numerical Vectors', 'sec.d2': 'Recognition runs locally using SFace cosine similarity over mathematical embeddings.',
        'sec.t3': 'Role-Scoped Access', 'sec.d3': 'Students see only their record; parents see only verified linked children.',
        'sec.t4': 'Manual Fallback Always', 'sec.d4': 'Faculty can verify, edit, or mark any student manually with instant audit logs.',
        'faq.title': 'Frequently Asked Questions',
        'faq.q1': 'How many students can be recognized in a single classroom photo?',
        'faq.a1': 'The YuNet + SFace pipeline comfortably detects and matches 20–50+ students in a single clear classroom photo in milliseconds. Good front lighting ensures the highest match rate.',
        'faq.q2': 'What if a student is missed or camera lighting is low?',
        'faq.a2': "Teachers can switch directly to Manual Roll Call or click any student's Quick-View modal to mark them Present, Absent, Late, or Excused for any date.",
        'faq.q3': 'Does face recognition send student photos to any external cloud?',
        'faq.a3': 'No. Everything runs locally on your campus server using Rust Axum, Python FastAPI (OpenCV YuNet + SFace), and PostgreSQL. No third-party cloud APIs are called.',
        'faq.q4': 'Can reports be printed or exported for university audits?',
        'faq.a4': 'Yes. Inside Reports & Leaves, faculty can filter by class, date range, and status, print a clean audit-ready sheet, or export the filtered rows to CSV in one click.',
        'footer.desc': 'Smart Campus & Multi-Face Attendance Portal powered by Rust Axum, Python FastAPI (YuNet + SFace), and PostgreSQL.',
        'footer.nav': 'Navigation', 'footer.quick': 'Quick Demo Sign In',
        'login.title': 'Sign In to RollLens', 'login.email': 'Email or Enrollment No.',
        'login.password': 'Password', 'login.submit': 'Sign In', 'login.demo': '1-Click Demo Fill:',
        'common.from': 'From Date', 'common.to': 'To Date', 'common.reason': 'Reason', 'common.markAllRead': 'Mark all read',
        'st.overall': 'Overall Attendance', 'st.face': 'Face Biometric', 'st.lateAbsent': 'Late / Absent', 'st.term': 'Current term',
        'st.predTitle': '75% Attendance Predictor', 'st.predSub': 'Simulate upcoming classes to see how attending or missing lectures impacts your eligibility.',
        'st.subjects': 'Subject-Wise Attendance', 'st.remarks': 'Faculty Remarks', 'st.notifs': 'Notifications',
        'st.history': 'Recent Attendance History', 'st.ttTitle': 'Weekly Class Timetable',
        'st.applyLeave': 'Apply for Leave', 'st.submitLeave': 'Submit Application', 'st.leaveHistory': 'My Leave History',
        'par.calendar': 'Monthly Calendar', 'par.recent': 'Recent Attendance & Remarks',
        'par.submitLeave': 'Submit Leave for Child', 'par.submitLeaveBtn': 'Submit Leave Request', 'par.leaveHistory': 'Child Leave History',
    },
    hi: {
        'brand.sub': 'स्मार्ट कैंपस पोर्टल',
        'nav.how': 'कैसे काम करता है', 'nav.features': 'विशेषताएं', 'nav.portals': 'पोर्टल',
        'nav.security': 'सुरक्षा', 'nav.faq': 'सवाल-जवाब', 'nav.signin': 'साइन इन',
        'hero.kicker': 'शैक्षणिक सत्र 2026–27 · ऑन-प्रिमाइस AI उपस्थिति',
        'hero.title': 'एक कक्षा फोटो।<br><span class="hero-title-accent">पूरी कक्षा की हाजिरी।</span>',
        'hero.lead': 'YuNet + SFace की मदद से एक फोटो से 20–50+ छात्रों को मिलीसेकंड में पहचानें — शिक्षक, एडमिन, छात्र और अभिभावक पोर्टल से लाइव जुड़ा हुआ।',
        'hero.ctaPrimary': 'पोर्टल में साइन इन करें', 'hero.ctaSecondary': '4 रोल डेमो देखें',
        'hero.m1': 'प्रति फोटो चेहरे', 'hero.m2': 'वेक्टर मैच गति', 'hero.m3': 'रोल पोर्टल', 'hero.m4': 'ऑन-प्रिमाइस डेटा',
        'hero.previewLive': 'नमूना स्कैन', 'hero.p1': 'चेहरे मिले', 'hero.p2': 'नमूना दर', 'hero.p3': 'मैनुअल जांच',
        'trust.t1': 'रियल-टाइम सिंक', 'trust.s1': 'लाइव WebSocket अपडेट',
        'trust.t2': 'प्रॉक्सी-मुक्त', 'trust.s2': '128-d बायोमेट्रिक वेक्टर',
        'trust.t3': '75% पूर्व चेतावनी', 'trust.s3': 'आवश्यक कक्षाओं की गणना',
        'trust.t4': 'ऑडिट रिपोर्ट', 'trust.s4': 'फ़िल्टर CSV व प्रिंट',
        'how.title': 'RollLens कैसे काम करता है',
        'how.sub': 'छात्र बस कक्षा में बैठें — न फोन लाइन, न QR स्कैन, न रोल-कॉल की देरी।',
        'how.s1t': 'फोटो लें या अपलोड करें', 'how.s1d': 'सीधे पोर्टल में फोन, लैपटॉप वेबकैम या RTSP CCTV स्ट्रीम से कक्षा की एक फोटो लें।',
        'how.s2t': 'AI हर चेहरे को पहचानता है', 'how.s2d': 'YuNet + SFace बिना किसी क्लाउड कॉल के मिलीसेकंड में चुनी गई कक्षा के छात्रों से मिलान करता है।',
        'how.s3t': 'सभी 4 पोर्टल तुरंत सिंक', 'how.s3d': 'उपस्थिति PostgreSQL में सेव होकर शिक्षक, एडमिन, छात्र और अभिभावक डैशबोर्ड पर लाइव दिखती है।',
        'feat.a.title': 'तेज़ 60-सेकंड कक्षा शुरुआत के लिए बना',
        'feat.a.desc': 'फोन या वेबकैम से AI स्कैन चलाएं, परिणाम देखें और छूटे छात्रों की मैनुअल हाजिरी बल्क सेव व Undo के साथ पूरी करें।',
        'feat.a.b1': 'फोन कैमरा, वेबकैम, ड्रैग-ड्रॉप और RTSP CCTV',
        'feat.a.b2': 'तुरंत Undo के साथ प्री-फिल्ड मैनुअल रोल कॉल',
        'feat.a.b3': 'बिना मिलान वाले चेहरों की 1-क्लिक समीक्षा',
        'feat.b.title': 'छात्रों व अभिभावकों के लिए 75% ट्रैकिंग',
        'feat.b.desc': 'सेमेस्टर के अंत में कोई झटका नहीं। छात्र लाइव स्लाइडर से आने वाली कक्षाएं जांचें और अभिभावक कैलेंडर व अवकाश ट्रैक करें।',
        'feat.b.b1': '75% तक पहुंचने के लिए आवश्यक कक्षाओं की सटीक गणना',
        'feat.b.b2': 'विषय-वार विवरण वाला क्लिकेबल मासिक कैलेंडर',
        'feat.b.b3': 'कई बच्चों के बीच स्विच व अवकाश इतिहास',
        'cap.t1': 'कॉनफ्लिक्ट-चेक समय-सारणी', 'cap.d1': 'सोम–शनि विजुअल ग्रिड, कमरा ओवरलैप जांच और 12-घंटे का समय।',
        'cap.t2': 'अवकाश और सूचनाएं', 'cap.d2': 'अभिभावक व छात्र ऑनलाइन अवकाश भेजें; शिक्षक टिप्पणी के साथ मंजूर करें।',
        'cap.t3': 'EN · हिन्दी · ગુજરાતી व CSV', 'cap.d3': 'बहुभाषी इंटरफ़ेस और ऑडिट-तैयार फ़िल्टर CSV व प्रिंट निर्यात।',
        'portals.title': 'सभी 4 पोर्टल देखें',
        'portals.sub': 'नीचे हर वर्कस्पेस देखें या किसी भी डेमो खाते से तुरंत साइन इन करें।',
        'role.teacher': 'शिक्षक', 'role.admin': 'एडमिन', 'role.student': 'छात्र', 'role.parent': 'अभिभावक',
        'sec.title': 'गोपनीयता-प्रथम कैंपस आर्किटेक्चर',
        'sec.sub': 'छात्रों का बायोमेट्रिक डेटा पूरी तरह आपके संस्थान के अपने सर्वर पर रहता है। कोई बाहरी क्लाउड API नहीं।',
        'sec.t1': 'ऑन-प्रिमाइस PostgreSQL', 'sec.d1': 'सभी छात्र रिकॉर्ड, लॉग और उपस्थिति इतिहास आपके कैंपस डेटाबेस में सुरक्षित।',
        'sec.t2': '128-d संख्यात्मक वेक्टर', 'sec.d2': 'पहचान स्थानीय रूप से SFace कोसाइन समानता द्वारा गणितीय वेक्टर पर चलती है।',
        'sec.t3': 'रोल-आधारित पहुंच', 'sec.d3': 'छात्र केवल अपना रिकॉर्ड और अभिभावक केवल जुड़े हुए बच्चे देख सकते हैं।',
        'sec.t4': 'हमेशा मैनुअल विकल्प', 'sec.d4': 'शिक्षक किसी भी समय मैनुअल सत्यापन और संशोधन कर सकते हैं।',
        'faq.title': 'अक्सर पूछे जाने वाले सवाल',
        'faq.q1': 'एक कक्षा फोटो में कितने छात्र पहचाने जा सकते हैं?',
        'faq.a1': 'YuNet + SFace पाइपलाइन एक स्पष्ट फोटो में 20–50+ छात्रों को मिलीसेकंड में पहचान लेती है।',
        'faq.q2': 'यदि कोई छात्र छूट जाए या रोशनी कम हो तो?',
        'faq.a2': 'शिक्षक तुरंत मैनुअल रोल कॉल या छात्र Quick-View से Present, Absent, Late या Excused दर्ज कर सकते हैं।',
        'faq.q3': 'क्या फोटो किसी बाहरी क्लाउड पर भेजी जाती है?',
        'faq.a3': 'नहीं। सब कुछ स्थानीय रूप से Rust Axum, FastAPI और PostgreSQL पर आपके सर्वर पर चलता है।',
        'faq.q4': 'क्या रिपोर्ट प्रिंट या CSV में डाउनलोड हो सकती हैं?',
        'faq.a4': 'हाँ। Reports & Leaves में फ़िल्टर की गई रिपोर्ट एक क्लिक में प्रिंट या CSV निर्यात करें।',
        'footer.desc': 'Rust Axum, Python FastAPI (YuNet + SFace) और PostgreSQL द्वारा संचालित स्मार्ट कैंपस व उपस्थिति पोर्टल।',
        'footer.nav': 'नेविगेशन', 'footer.quick': 'त्वरित डेमो साइन इन',
        'login.title': 'RollLens में साइन इन करें', 'login.email': 'ईमेल या एनरोलमेंट नं.',
        'login.password': 'पासवर्ड', 'login.submit': 'साइन इन', 'login.demo': '1-क्लिक डेमो भरें:',
        'common.from': 'प्रारंभ तिथि', 'common.to': 'अंतिम तिथि', 'common.reason': 'कारण', 'common.markAllRead': 'सभी पढ़ा चिह्नित करें',
        'st.overall': 'कुल उपस्थिति', 'st.face': 'फेस बायोमेट्रिक', 'st.lateAbsent': 'देर / अनुपस्थित', 'st.term': 'वर्तमान सत्र',
        'st.predTitle': '75% उपस्थिति प्रेडिक्टर', 'st.predSub': 'देखें कि अगली कक्षाएं लेने या छोड़ने से आपकी पात्रता पर क्या असर पड़ेगा।',
        'st.subjects': 'विषय-वार उपस्थिति', 'st.remarks': 'शिक्षक टिप्पणियां', 'st.notifs': 'सूचनाएं',
        'st.history': 'हाल की उपस्थिति', 'st.ttTitle': 'साप्ताहिक कक्षा समय-सारणी',
        'st.applyLeave': 'अवकाश आवेदन करें', 'st.submitLeave': 'आवेदन जमा करें', 'st.leaveHistory': 'मेरा अवकाश इतिहास',
        'par.calendar': 'मासिक कैलेंडर', 'par.recent': 'हाल की उपस्थिति व टिप्पणियां',
        'par.submitLeave': 'बच्चे के लिए अवकाश आवेदन', 'par.submitLeaveBtn': 'अवकाश अनुरोध भेजें', 'par.leaveHistory': 'बच्चे का अवकाश इतिहास',
    },
    gu: {
        'brand.sub': 'સ્માર્ટ કેમ્પસ પોર્ટલ',
        'nav.how': 'કેવી રીતે કામ કરે છે', 'nav.features': 'સુવિધાઓ', 'nav.portals': 'પોર્ટલ',
        'nav.security': 'સુરક્ષા', 'nav.faq': 'પ્રશ્નોત્તરી', 'nav.signin': 'સાઇન ઇન',
        'hero.kicker': 'શૈક્ષણિક સત્ર 2026–27 · ઓન-પ્રિમાઇસ AI હાજરી',
        'hero.title': 'એક વર્ગખંડ ફોટો.<br><span class="hero-title-accent">આખા વર્ગની હાજરી.</span>',
        'hero.lead': 'YuNet + SFace વડે એક જ ફોટોમાંથી 20–50+ વિદ્યાર્થીઓને મિલિસેકન્ડમાં ઓળખો — શિક્ષક, એડમિન, વિદ્યાર્થી અને વાલી પોર્ટલ સાથે લાઇવ.',
        'hero.ctaPrimary': 'પોર્ટલમાં સાઇન ઇન કરો', 'hero.ctaSecondary': '4 રોલ ડેમો જુઓ',
        'hero.m1': 'પ્રતિ ફોટો ચહેરા', 'hero.m2': 'વેક્ટર મેચ ઝડપ', 'hero.m3': 'રોલ પોર્ટલ', 'hero.m4': 'ઓન-પ્રિમાઇસ ડેટા',
        'hero.previewLive': 'નમૂના સ્કેન', 'hero.p1': 'ચહેરા મળ્યા', 'hero.p2': 'નમૂના દર', 'hero.p3': 'મેન્યુઅલ તપાસ',
        'trust.t1': 'રીઅલ-ટાઇમ સિંક', 'trust.s1': 'લાઇવ WebSocket અપડેટ્સ',
        'trust.t2': 'પ્રોક્સી-મુક્ત', 'trust.s2': '128-d બાયોમેટ્રિક વેક્ટર',
        'trust.t3': '75% પૂર્વ ચેતવણી', 'trust.s3': 'જરૂરી વર્ગોની ગણતરી',
        'trust.t4': 'ઓડિટ રિપોર્ટ્સ', 'trust.s4': 'ફિલ્ટર CSV અને પ્રિન્ટ',
        'how.title': 'RollLens કેવી રીતે કામ કરે છે',
        'how.sub': 'વિદ્યાર્થીઓ માત્ર વર્ગમાં બેસે — કોઈ ફોન લાઇન નહીં, QR સ્કેન નહીં, રોલ-કોલ વિલંબ નહીં.',
        'how.s1t': 'ફોટો લો અથવા અપલોડ કરો', 'how.s1d': 'પોર્ટલમાં સીધા ફોન, લેપટોપ વેબકેમ અથવા RTSP CCTV સ્ટ્રીમથી વર્ગનો એક ફોટો લો.',
        'how.s2t': 'AI દરેક ચહેરો ઓળખે છે', 'how.s2d': 'YuNet + SFace કોઈ પણ ક્લાઉડ કોલ વિના મિલિસેકન્ડમાં પસંદ કરેલ વર્ગ સાથે મેચ કરે છે.',
        'how.s3t': 'બધા 4 પોર્ટલ તરત સિંક', 'how.s3d': 'હાજરી PostgreSQL માં સેવ થઈ શિક્ષક, એડમિન, વિદ્યાર્થી અને વાલી ડેશબોર્ડ પર લાઇવ દેખાય છે.',
        'feat.a.title': 'ઝડપી 60-સેકન્ડ લેક્ચર શરૂઆત માટે',
        'feat.a.desc': 'ફોન કે વેબકેમથી AI સ્કેન કરો, પરિણામ જુઓ અને બાકી વિદ્યાર્થીઓની મેન્યુઅલ હાજરી બલ્ક સેવ અને Undo સાથે પૂરી કરો.',
        'feat.a.b1': 'ફોન કેમેરા, વેબકેમ, ડ્રેગ-ડ્રોપ અને RTSP CCTV',
        'feat.a.b2': 'તરત Undo સાથે પ્રી-ફિલ્ડ મેન્યુઅલ રોલ કોલ',
        'feat.a.b3': 'મેચ ન થયેલા ચહેરાની 1-ક્લિક સમીક્ષા',
        'feat.b.title': 'વિદ્યાર્થીઓ અને વાલીઓ માટે 75% ટ્રેકિંગ',
        'feat.b.desc': 'સેમેસ્ટરના અંતે કોઈ આશ્ચર્ય નહીં. વિદ્યાર્થીઓ સ્લાઇડરથી આગામી વર્ગો તપાસે અને વાલીઓ કેલેન્ડર અને રજા ટ્રેક કરે.',
        'feat.b.b1': '75% સુધી પહોંચવા જરૂરી વર્ગોની ચોક્કસ ગણતરી',
        'feat.b.b2': 'વિષય-વાર વિગત સાથે ક્લિકેબલ માસિક કેલેન્ડર',
        'feat.b.b3': 'એકથી વધુ બાળકો સ્વિચ અને રજા ઇતિહાસ',
        'cap.t1': 'કોન્ફ્લિક્ટ-ચેક સમયપત્રક', 'cap.d1': 'સોમ–શનિ વિઝ્યુઅલ ગ્રિડ, રૂમ ઓવરલેપ તપાસ અને 12-કલાક સમય.',
        'cap.t2': 'રજાઓ અને સૂચનાઓ', 'cap.d2': 'વાલી અને વિદ્યાર્થી ઓનલાઇન રજા મોકલે; શિક્ષક ટિપ્પણી સાથે મંજૂર કરે.',
        'cap.t3': 'EN · हिन्दी · ગુજરાતી અને CSV', 'cap.d3': 'બહુભાષી ઇન્ટરફેસ અને ઓડિટ-રેડી ફિલ્ટર CSV અને પ્રિન્ટ નિકાસ.',
        'portals.title': 'બધા 4 પોર્ટલ જુઓ',
        'portals.sub': 'નીચે દરેક વર્કસ્પેસ જુઓ અથવા કોઈ પણ ડેમો એકાઉન્ટથી તરત સાઇન ઇન કરો.',
        'role.teacher': 'શિક્ષક', 'role.admin': 'એડમિન', 'role.student': 'વિદ્યાર્થી', 'role.parent': 'વાલી',
        'sec.title': 'ગોપનીયતા-પ્રથમ કેમ્પસ આર્કિટેક્ચર',
        'sec.sub': 'વિદ્યાર્થીઓનો બાયોમેટ્રિક ડેટા સંપૂર્ણપણે તમારી સંસ્થાના પોતાના સર્વર પર રહે છે. કોઈ બાહ્ય ક્લાઉડ API નહીં.',
        'sec.t1': 'ઓન-પ્રિમાઇસ PostgreSQL', 'sec.d1': 'બધા વિદ્યાર્થી રેકોર્ડ્સ, લોગ્સ અને હાજરી ઇતિહાસ તમારા કેમ્પસ ડેટાબેઝમાં સુરક્ષિત.',
        'sec.t2': '128-d ગાણિતિક વેક્ટર', 'sec.d2': 'ઓળખ સ્થાનિક રીતે SFace કોસાઇન સમાનતા દ્વારા વેક્ટર પર ચાલે છે.',
        'sec.t3': 'રોલ-આધારિત ઍક્સેસ', 'sec.d3': 'વિદ્યાર્થી માત્ર પોતાનો રેકોર્ડ અને વાલી માત્ર જોડાયેલા બાળકો જોઈ શકે.',
        'sec.t4': 'હંમેશા મેન્યુઅલ વિકલ્પ', 'sec.d4': 'શિક્ષકો ગમે ત્યારે મેન્યુઅલ ચકાસણી અને સુધારો કરી શકે.',
        'faq.title': 'વારંવાર પૂછાતા પ્રશ્નો',
        'faq.q1': 'એક વર્ગખંડ ફોટોમાં કેટલા વિદ્યાર્થીઓ ઓળખી શકાય?',
        'faq.a1': 'YuNet + SFace પાઇપલાઇન એક સ્પષ્ટ ફોટોમાં 20–50+ વિદ્યાર્થીઓને મિલિસેકન્ડમાં ઓળખે છે.',
        'faq.q2': 'જો કોઈ વિદ્યાર્થી રહી જાય અથવા પ્રકાશ ઓછો હોય તો?',
        'faq.a2': 'શિક્ષકો તરત મેન્યુઅલ રોલ કોલ અથવા વિદ્યાર્થી Quick-View થી Present, Absent, Late કે Excused નોંધી શકે.',
        'faq.q3': 'શું ફોટો કોઈ બાહ્ય ક્લાઉડ પર મોકલાય છે?',
        'faq.a3': 'ના. બધું સ્થાનિક રીતે Rust Axum, FastAPI અને PostgreSQL પર તમારા સર્વર પર ચાલે છે.',
        'faq.q4': 'શું રિપોર્ટ્સ પ્રિન્ટ કે CSV માં ડાઉનલોડ થાય?',
        'faq.a4': 'હા. Reports & Leaves માંથી ફિલ્ટર કરેલ રિપોર્ટ એક ક્લિકમાં પ્રિન્ટ કે CSV નિકાસ કરો.',
        'footer.desc': 'Rust Axum, Python FastAPI (YuNet + SFace) અને PostgreSQL દ્વારા સંચાલિત સ્માર્ટ કેમ્પસ અને હાજરી પોર્ટલ.',
        'footer.nav': 'નેવિગેશન', 'footer.quick': 'ઝડપી ડેમો સાઇન ઇન',
        'login.title': 'RollLens માં સાઇન ઇન કરો', 'login.email': 'ઇમેઇલ અથવા એનરોલમેન્ટ નં.',
        'login.password': 'પાસવર્ડ', 'login.submit': 'સાઇન ઇન', 'login.demo': '1-ક્લિક ડેમો ભરો:',
        'common.from': 'શરૂઆત તારીખ', 'common.to': 'અંતિમ તારીખ', 'common.reason': 'કારણ', 'common.markAllRead': 'બધું વાંચ્યું ચિહ્નિત કરો',
        'st.overall': 'કુલ હાજરી', 'st.face': 'ફેસ બાયોમેટ્રિક', 'st.lateAbsent': 'મોડા / ગેરહાજર', 'st.term': 'ચાલુ સત્ર',
        'st.predTitle': '75% હાજરી પ્રેડિક્ટર', 'st.predSub': 'જુઓ કે આગામી વર્ગો ભરવાથી કે ચૂકવાથી તમારી પાત્રતા પર શું અસર થાય છે.',
        'st.subjects': 'વિષય-વાર હાજરી', 'st.remarks': 'શિક્ષક ટિપ્પણીઓ', 'st.notifs': 'સૂચનાઓ',
        'st.history': 'તાજેતરની હાજરી', 'st.ttTitle': 'સાપ્તાહિક વર્ગ સમયપત્રક',
        'st.applyLeave': 'રજા અરજી કરો', 'st.submitLeave': 'અરજી સબમિટ કરો', 'st.leaveHistory': 'મારો રજા ઇતિહાસ',
        'par.calendar': 'માસિક કેલેન્ડર', 'par.recent': 'તાજેતરની હાજરી અને ટિપ્પણીઓ',
        'par.submitLeave': 'બાળક માટે રજા અરજી', 'par.submitLeaveBtn': 'રજા વિનંતી મોકલો', 'par.leaveHistory': 'બાળકનો રજા ઇતિહાસ',
    },
};

function setLanguage(lang) {
    state.lang = ['en', 'hi', 'gu'].includes(lang) ? lang : 'en';
    localStorage.setItem('tm_lang', state.lang);
    document.documentElement.lang = state.lang;
    const sel = document.getElementById('langSelect');
    if (sel) sel.value = state.lang;
    const landSel = document.getElementById('landingLangSelect');
    if (landSel) landSel.value = state.lang;

    const dict = I18N[state.lang] || I18N.en;
    document.querySelectorAll('.nav-link-item[data-view]').forEach(btn => {
        const subKey = btn.dataset.subtabTarget ? `sub:${btn.dataset.subtabTarget}` : null;
        const key = (subKey && dict[subKey]) ? subKey : btn.dataset.view;
        const span = btn.querySelector('.nav-left span');
        if (span && dict[key]) {
            span.textContent = dict[key];
            btn.setAttribute('title', dict[key]);
            btn.setAttribute('aria-label', dict[key]);
        }
    });
    const activeBtn = document.querySelector('.nav-link-item.active');
    if (activeBtn) {
        const subKey = activeBtn.dataset.subtabTarget ? `sub:${activeBtn.dataset.subtabTarget}` : null;
        const key = (subKey && dict[subKey]) ? subKey : activeBtn.dataset.view;
        if (dict[key]) document.getElementById('pageTitle').textContent = dict[key];
    }

    const uiDict = I18N_UI[state.lang] || I18N_UI.en;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const k = el.getAttribute('data-i18n');
        if (uiDict[k] !== undefined) el.textContent = uiDict[k];
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
        const k = el.getAttribute('data-i18n-html');
        if (uiDict[k] !== undefined) el.innerHTML = uiDict[k];
    });
    updateLandingAuthButton();
}

function speakGuidance(text) {
    const toggle = document.getElementById('voiceGuidanceToggle');
    if (!toggle || !toggle.checked || !('speechSynthesis' in window)) return;
    try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = state.lang === 'hi' ? 'hi-IN' : state.lang === 'gu' ? 'gu-IN' : 'en-IN';
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
    } catch (_) {}
}

function showToast(message, type = 'success') {
    const stack = document.getElementById('toastStack');
    const el = document.createElement('div');
    el.className = `tm-toast ${type}`;
    const icon = type === 'error' ? 'fa-circle-xmark text-danger' : type === 'info' ? 'fa-circle-info text-warning' : 'fa-circle-check text-success';
    el.innerHTML = `<i class="fas ${icon}"></i><span>${escapeHtml(message)}</span>`;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3600);
}

function openLoginModal(demoEmail, demoPassword) {
    document.getElementById('loginError').classList.add('d-none');
    if (demoEmail && demoPassword) fillDemo(demoEmail, demoPassword);
    bootstrap.Modal.getOrCreateInstance(document.getElementById('loginModal')).show();
}

function fillDemo(email, password) {
    document.getElementById('loginEmail').value = email;
    document.getElementById('loginPassword').value = password;
}

async function apiFetch(url, options = {}) {
    const headers = options.headers ? { ...options.headers } : {};
    if (state.token) headers['Authorization'] = `Bearer ${state.token}`;
    const resp = await fetch(url, { ...options, headers });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
        if (resp.status === 401 && !url.includes('/api/auth/login')) logout();
        throw new Error(data.detail || data.message || `HTTP ${resp.status}`);
    }
    return data;
}

// ── Auth ────────────────────────────────────────────────────────────────────
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    const btn = document.getElementById('loginBtn');
    errEl.classList.add('d-none');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Signing in...';
    try {
        const res = await apiFetch('/api/auth/login', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: document.getElementById('loginEmail').value.trim(),
                password: document.getElementById('loginPassword').value,
            }),
        });
        state.token = res.token; state.user = res.user;
        localStorage.setItem('tm_token', res.token);
        localStorage.setItem('tm_user', JSON.stringify(res.user));
        const lm = bootstrap.Modal.getInstance(document.getElementById('loginModal'));
        if (lm) lm.hide();
        await enterApp();
    } catch (err) {
        errEl.textContent = err.message; errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false; btn.innerHTML = '<i class="fas fa-arrow-right-to-bracket me-2"></i>Sign In';
    }
});

let _suppressHashSync = false;

function parseRouteHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '').trim();
    if (!raw) return { view: null, subtab: null };
    const parts = raw.split('/').filter(Boolean);
    return { view: parts[0] || null, subtab: parts[1] || null };
}

function writeRouteHash(viewName, subtabKey = null) {
    if (_suppressHashSync || !state.token || !viewName) return;
    const nextHash = subtabKey ? `#/${viewName}/${subtabKey}` : `#/${viewName}`;
    if (location.hash !== nextHash) {
        history.replaceState(null, '', nextHash);
    }
}

function logout() {
    stopCamera();
    if (state.ws) state.ws.close();
    state.token = null; state.user = null;
    localStorage.removeItem('tm_token'); localStorage.removeItem('tm_user');
    delete document.body.dataset.role;
    const mbn = document.getElementById('mobileBottomNav');
    if (mbn) mbn.classList.remove('visible');
    document.getElementById('appShell').classList.add('d-none');
    document.getElementById('loginView').classList.remove('d-none');
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    updateLandingAuthButton();
}
document.getElementById('logoutBtn').addEventListener('click', logout);

async function enterApp(initialRoute = null) {
    document.getElementById('loginView').classList.add('d-none');
    document.getElementById('appShell').classList.remove('d-none');
    const role = state.user?.role || 'teacher';
    document.body.dataset.role = role;

    document.getElementById('sidebarUserName').textContent = state.user?.name || 'User';
    document.getElementById('sidebarUserEmail').textContent = state.user?.email || '';
    document.getElementById('sidebarRoleBadge').textContent = role === 'teacher' ? 'FACULTY' : role.toUpperCase();

    const subLabels = {
        admin: 'Campus Console',
        teacher: 'Teaching Workspace',
        student: 'Student Portal',
        parent: 'Parent Portal',
    };
    const subEl = document.getElementById('sidebarBrandSub');
    if (subEl) subEl.textContent = subLabels[role] || 'Smart Campus Portal';

    const pillLabels = {
        admin: 'Admin Console',
        teacher: 'Faculty Workspace',
        student: 'Student Portal',
        parent: 'Parent Portal',
    };
    const pillEl = document.getElementById('roleContextPill');
    if (pillEl) pillEl.textContent = pillLabels[role] || role;

    const greet = getTimeGreeting();
    ['adminGreeting', 'dashGreeting', 'stGreeting'].forEach(id => {
        const gEl = document.getElementById(id);
        if (gEl) gEl.textContent = greet;
    });

    if (localStorage.getItem('tm_sidebar_collapsed') === '1') {
        document.body.classList.add('sidebar-collapsed');
    }
    renderMobileBottomNav(role);

    document.getElementById('nav-admin').classList.toggle('d-none', role !== 'admin');
    document.getElementById('nav-teacher').classList.toggle('d-none', role !== 'teacher');
    document.getElementById('nav-student').classList.toggle('d-none', role !== 'student');
    document.getElementById('nav-parent').classList.toggle('d-none', role !== 'parent');
    document.getElementById('adminTabBtn').classList.toggle('d-none', role !== 'admin');

    document.getElementById('manualDate').value = getLocalISODate();
    renderAcademicMilestones();
    setLanguage(state.lang);
    startTopbarClock();
    initWebSocket();

    const allowedByRole = {
        student: ['student-home', 'student-timetable', 'student-leaves'],
        parent: ['parent-home'],
        admin: ['admin-dashboard', 'attendance-hub', 'academics-hub', 'reports-hub', 'comms-hub'],
        teacher: ['dashboard', 'attendance-hub', 'academics-hub', 'reports-hub', 'comms-hub'],
    };
    const defaultView = role === 'student' ? 'student-home' : role === 'parent' ? 'parent-home' : role === 'admin' ? 'admin-dashboard' : 'dashboard';
    const route = initialRoute || parseRouteHash();

    if (role === 'admin' || role === 'teacher') {
        await loadLookups();
    }

    if (route.view && (allowedByRole[role] || []).includes(route.view)) {
        if (route.subtab && document.querySelector(`#view-${route.view} [data-subtab="${route.subtab}"]`)) {
            openHubSubtab(route.view, route.subtab);
        } else {
            switchView(route.view);
        }
    } else {
        switchView(defaultView);
    }
}

// ── Navigation & Sub-tabs ───────────────────────────────────────────────────
function openHubSubtab(hubId, subtabKey) {
    switchView(hubId, subtabKey);
    const tabBtn = document.querySelector(`#view-${hubId} [data-subtab="${subtabKey}"]`);
    if (tabBtn) tabBtn.click();
}

function switchView(viewName, subtabTarget = null) {
    document.querySelectorAll('.app-view').forEach(el => el.classList.add('d-none'));
    const viewEl = document.getElementById(`view-${viewName}`);
    if (viewEl) viewEl.classList.remove('d-none');

    document.querySelectorAll('.nav-link-item').forEach(btn => {
        const sameView = btn.dataset.view === viewName;
        if (subtabTarget && btn.dataset.subtabTarget) {
            btn.classList.toggle('active', sameView && btn.dataset.subtabTarget === subtabTarget);
        } else if (!btn.dataset.subtabTarget) {
            btn.classList.toggle('active', sameView && !subtabTarget);
        } else {
            btn.classList.toggle('active', sameView && btn === document.querySelector(`.nav-link-item[data-view="${viewName}"]`));
        }
    });

    const dict = I18N[state.lang];
    const activeBtn = document.querySelector('.nav-link-item.active');
    const subKey = activeBtn?.dataset.subtabTarget ? `sub:${activeBtn.dataset.subtabTarget}` : null;
    document.getElementById('pageTitle').textContent =
        (state.lang !== 'en' && subKey && dict?.[subKey]) ? dict[subKey]
        : (state.lang !== 'en' && dict?.[viewName]) ? dict[viewName]
        : (VIEW_TITLES[viewName] || 'RollLens');

    document.getElementById('sidebar').classList.remove('open');
    const bd = document.getElementById('sidebarBackdrop');
    if (bd) bd.classList.add('d-none');

    document.querySelectorAll('#mobileBottomNav button').forEach(b => {
        b.classList.toggle('active', b.dataset.mbnView === viewName);
    });

    writeRouteHash(viewName, subtabTarget);

    if (viewName === 'admin-dashboard') loadAdminDashboard();
    if (viewName === 'dashboard') loadDashboard();
    if (viewName === 'attendance-hub') loadTodayClassAttendance();
    if (viewName === 'academics-hub' && !subtabTarget) loadStudents();
    if (viewName === 'reports-hub' && !subtabTarget) loadAttendanceReport();
    if (viewName === 'comms-hub' && !subtabTarget) loadCommsView();
    if (viewName.startsWith('student-')) loadStudentPortal();
    if (viewName === 'parent-home') loadParentPortal();
}

function switchSubTab(hubId, subtabKey, btnEl) {
    const hub = document.getElementById(`view-${hubId}`);
    hub.querySelectorAll('.pill-tab').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
    hub.querySelectorAll('.subtab-pane').forEach(p => p.classList.add('d-none'));
    document.getElementById(`subtab-${subtabKey}`).classList.remove('d-none');
    writeRouteHash(hubId, subtabKey);
}

window.addEventListener('hashchange', () => {
    if (!state.token) return;
    const route = parseRouteHash();
    if (!route.view) return;
    _suppressHashSync = true;
    try {
        if (route.subtab && document.querySelector(`#view-${route.view} [data-subtab="${route.subtab}"]`)) {
            openHubSubtab(route.view, route.subtab);
        } else if (document.getElementById(`view-${route.view}`)) {
            switchView(route.view);
        }
    } finally {
        _suppressHashSync = false;
    }
});

// Keyboard accessibility for clickable role="button" cards/tiles
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target;
    if (el && el.getAttribute && el.getAttribute('role') === 'button' && el.tagName !== 'BUTTON' && el.tagName !== 'A') {
        e.preventDefault();
        el.click();
    }
});

function setScanSource(mode, btnEl) {
    document.querySelectorAll('.source-mode-btn').forEach(b => { b.classList.remove('btn-dark', 'active'); b.classList.add('btn-outline-dark'); });
    btnEl.classList.remove('btn-outline-dark'); btnEl.classList.add('btn-dark', 'active');
    ['upload', 'webcam', 'rtsp'].forEach(m => document.getElementById(`src-${m}`).classList.toggle('d-none', m !== mode));
    if (mode !== 'webcam') stopCamera();
}

document.querySelectorAll('.nav-link-item').forEach(btn => {
    btn.addEventListener('click', () => {
        if (btn.dataset.subtabTarget) openHubSubtab(btn.dataset.view, btn.dataset.subtabTarget);
        else switchView(btn.dataset.view);
    });
});
document.getElementById('mobileMenuBtn').addEventListener('click', () => {
    const isOpen = document.getElementById('sidebar').classList.toggle('open');
    const bd = document.getElementById('sidebarBackdrop');
    if (bd) bd.classList.toggle('d-none', !isOpen);
});

// ── Admin Campus Overview Loader ────────────────────────────────────────────
async function loadAdminDashboard() {
    document.getElementById('adminWelcomeName').textContent = state.user?.name || 'Administrator';
    try {
        const [stats, usersRes, deptsRes, stRes, detRes, analytics] = await Promise.all([
            apiFetch('/api/dashboard/stats'),
            apiFetch('/api/users').catch(() => ({ items: [] })),
            apiFetch('/api/departments').catch(() => ({ items: [] })),
            apiFetch('/api/students').catch(() => ({ students: [] })),
            apiFetch('/api/attendance/detention').catch(() => ({ items: [] })),
            apiFetch('/api/dashboard/analytics').catch(() => ({ class_rates: [] })),
        ]);

        const allStudents = stRes.students || [];
        const totalSt = stats.total_students ?? allStudents.length;
        const enrolled = allStudents.filter(s => s.face_scan_status === 'SCANNED' || s.face_scan_status === 'DONE').length;
        const pending = Math.max(0, allStudents.length - enrolled);
        const facePct = allStudents.length ? Math.round((enrolled / allStudents.length) * 100) : 0;
        const detList = detRes.items || [];
        const pendingLeaves = stats.pending_leaves_count ?? 0;

        document.getElementById('admStatStudents').textContent = totalSt;
        document.getElementById('admStatFaculty').textContent = (usersRes.items || []).length;
        document.getElementById('admStatDepts').textContent = (deptsRes.items || []).length;
        document.getElementById('admStatFacePct').textContent = `${facePct}%`;
        document.getElementById('admStatFaceSub').textContent = `${enrolled} enrolled`;
        document.getElementById('admStatDetention').textContent = detList.length;
        document.getElementById('admStatLeaves').textContent = pendingLeaves;

        // Sidebar Badges
        const setBadge = (id, count) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.textContent = count;
            el.classList.toggle('d-none', !(count > 0));
        };
        setBadge('adminStudentsCountBadge', totalSt);
        setBadge('adminDetentionBadge', detList.length);
        setBadge('adminPendingLeavesBadge', pendingLeaves);

        // Biometric Coverage Widget
        const ring = document.getElementById('admFaceRing');
        if (ring) {
            ring.style.setProperty('--pct', facePct);
            ring.classList.toggle('risk', allStudents.length > 0 && facePct < 60);
        }
        document.getElementById('admFaceRingPct').textContent = `${facePct}%`;
        document.getElementById('admFaceEnrolledCount').textContent = `${enrolled} / ${allStudents.length}`;
        document.getElementById('admFacePendingCount').textContent = pending > 0 ? `${pending} pending enrollment` : 'All enrolled!';
        document.getElementById('admFaceBar').style.width = `${facePct}%`;

        // At-Risk Detention Preview (Top 5)
        document.getElementById('adminDetentionPreviewBody').innerHTML = detList.slice(0, 5).map(r => `
            <tr>
                <td><span class="code-pill">${escapeHtml(r.enrollment)}</span></td>
                <td class="fw-semibold">${escapeHtml(r.name)}</td>
                <td>${escapeHtml(r.class_name)} ${escapeHtml(r.section || '')}</td>
                <td>${r.present_count} / ${r.total_count}</td>
                <td><span class="badge badge-contrast-danger">${r.attendance_pct}%</span></td>
                <td class="text-end"><button type="button" class="btn btn-sm btn-outline-primary" onclick="openStudentQuickView(${r.student_id || r.id})" title="Quick view student" aria-label="View ${escapeHtml(r.name)}"><i class="fas fa-eye"></i></button></td>
            </tr>
        `).join('') || '<tr><td colspan="6">' + renderEmptyState('fa-circle-check', 'All students above 75%', 'No detention alerts right now.') + '</td></tr>';

        // Class-Wise Attendance Comparison Chart
        if (typeof Chart !== 'undefined') {
            const ctx = document.getElementById('adminClassRateChart');
            if (ctx) {
                if (state.charts.adminClassRate) state.charts.adminClassRate.destroy();
                const rates = analytics.class_rates || [];
                state.charts.adminClassRate = new Chart(ctx, {
                    type: 'bar',
                    data: {
                        labels: rates.map(c => c.label),
                        datasets: [{
                            label: 'Attendance %',
                            data: rates.map(c => c.pct),
                            backgroundColor: rates.map(c => c.pct >= 75 ? '#10b981' : '#e11d48'),
                            borderRadius: 8,
                        }],
                    },
                    plugins: [threshold75Plugin],
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        scales: { y: { beginAtZero: true, max: 100 } },
                        plugins: { legend: { display: false } },
                    },
                });
            }
        }
    } catch (err) {
        showToast('Admin overview error: ' + err.message, 'error');
    }
}

// ── Quick Jump Command Palette (Ctrl+K) ─────────────────────────────────────
function getCommandActions() {
    const role = state.user?.role || 'teacher';
    if (role === 'student') {
        return [
            { label: 'My Attendance & Predictor', icon: 'fa-house', run: () => switchView('student-home') },
            { label: 'Weekly Class Timetable', icon: 'fa-calendar-days', run: () => switchView('student-timetable') },
            { label: 'Apply for Leave', icon: 'fa-calendar-plus', run: () => switchView('student-leaves') },
            { label: 'Profile & Change Password', icon: 'fa-user-gear', run: () => openProfileModal() },
        ];
    }
    if (role === 'parent') {
        return [
            { label: 'Child Attendance Calendar', icon: 'fa-children', run: () => switchView('parent-home') },
            { label: 'Profile & Change Password', icon: 'fa-user-gear', run: () => openProfileModal() },
        ];
    }
    if (role === 'admin') {
        return [
            { label: 'Campus Overview', icon: 'fa-gauge-high', run: () => switchView('admin-dashboard') },
            { label: 'Faculty, Parents & Departments', icon: 'fa-users-cog', run: () => openHubSubtab('comms-hub', 'comm-admin') },
            { label: 'Depts, Classes & Subjects', icon: 'fa-building-columns', run: () => openHubSubtab('academics-hub', 'acad-classes') },
            { label: 'Students & Face Status', icon: 'fa-user-graduate', run: () => openHubSubtab('academics-hub', 'acad-students') },
            { label: 'Detention List (<75%)', icon: 'fa-triangle-exclamation', run: () => openHubSubtab('reports-hub', 'rep-detention') },
            { label: 'Attendance Reports & CSV', icon: 'fa-chart-bar', run: () => openHubSubtab('reports-hub', 'rep-records') },
            { label: 'Campus Notices', icon: 'fa-bullhorn', run: () => openHubSubtab('comms-hub', 'comm-remarks') },
            { label: 'Backup AI Face Scanner', icon: 'fa-camera', run: () => switchView('attendance-hub') },
            { label: 'Profile & Change Password', icon: 'fa-user-gear', run: () => openProfileModal() },
        ];
    }
    return [
        { label: 'Dashboard Overview', icon: 'fa-house', run: () => switchView('dashboard') },
        { label: 'Launch AI Face Scanner', icon: 'fa-camera', run: () => switchView('attendance-hub') },
        { label: 'Manual Roll Call (Bulk)', icon: 'fa-clipboard-check', run: () => { switchView('attendance-hub'); document.querySelector('[data-subtab=att-manual]').click(); } },
        { label: 'Students & Face Status', icon: 'fa-user-graduate', run: () => openHubSubtab('academics-hub', 'acad-students') },
        { label: 'Register New Student', icon: 'fa-user-plus', run: () => bootstrap.Modal.getOrCreateInstance(document.getElementById('registerStudentModal')).show() },
        { label: 'Weekly Timetable Grid', icon: 'fa-calendar-days', run: () => openHubSubtab('academics-hub', 'acad-timetable') },
        { label: 'Attendance Reports & CSV', icon: 'fa-chart-bar', run: () => openHubSubtab('reports-hub', 'rep-records') },
        { label: 'Detention List (<75%)', icon: 'fa-triangle-exclamation', run: () => openHubSubtab('reports-hub', 'rep-detention') },
        { label: 'Review Leave Requests', icon: 'fa-envelope-open-text', run: () => openHubSubtab('reports-hub', 'rep-leaves') },
        { label: 'Notices & Remarks', icon: 'fa-bullhorn', run: () => openHubSubtab('comms-hub', 'comm-remarks') },
        { label: 'Profile & Change Password', icon: 'fa-user-gear', run: () => openProfileModal() },
    ];
}

let _cmdSelectedIdx = 0;

function openCommandPalette() {
    if (!state.token) return;
    const inp = document.getElementById('cmdSearchInput');
    if (inp) inp.value = '';
    _cmdSelectedIdx = 0;
    renderCommandItems();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('commandPaletteModal')).show();
    setTimeout(() => inp?.focus(), 180);
}

function renderCommandItems() {
    const q = (document.getElementById('cmdSearchInput')?.value || '').trim().toLowerCase();
    const list = getCommandActions().filter(a => !q || a.label.toLowerCase().includes(q));

    // Include live matching classes & cached students for teacher/admin
    if (q.length >= 2 && (state.user?.role === 'teacher' || state.user?.role === 'admin')) {
        (state.classes || [])
            .filter(c => `${c.class_name} ${c.section || ''} ${c.semester || ''}`.toLowerCase().includes(q))
            .slice(0, 4)
            .forEach(c => list.push({
                label: `Class: ${c.class_name}${c.section ? ' - ' + c.section : ''}${c.semester ? ' (Sem ' + c.semester + ')' : ''}`,
                icon: 'fa-chalkboard',
                run: () => { openHubSubtab('academics-hub', 'acad-students'); setTimeout(() => openClassRoster(c.id), 120); },
            }));
        (state.allStudentsCache || [])
            .filter(s => String(s.name || '').toLowerCase().includes(q) || String(s.enrollment || '').toLowerCase().includes(q))
            .slice(0, 5)
            .forEach(s => list.push({
                label: `Student: ${s.name} (${s.enrollment})`,
                icon: 'fa-user-graduate',
                run: () => openStudentQuickView(s.id),
            }));
    }

    const container = document.getElementById('cmdItemsList');
    if (!container) return;
    window._lastCmdList = list;
    if (_cmdSelectedIdx >= list.length) _cmdSelectedIdx = 0;
    container.innerHTML = list.map((a, idx) => `
        <button type="button" role="option" aria-selected="${idx === _cmdSelectedIdx}" class="cmd-item ${idx === _cmdSelectedIdx ? 'is-selected' : ''}" data-cmd-idx="${idx}" onclick="runCommandAction(${idx})">
            <span><i class="fas ${a.icon} text-primary me-2" style="width:18px;"></i>${escapeHtml(a.label)}</span>
            <i class="fas fa-arrow-right small opacity-50"></i>
        </button>
    `).join('') || '<div class="text-center text-muted small py-3">No matching views, classes, or students</div>';
}

function updateCmdSelection() {
    const items = document.querySelectorAll('#cmdItemsList .cmd-item');
    items.forEach((el, idx) => {
        const active = idx === _cmdSelectedIdx;
        el.classList.toggle('is-selected', active);
        el.setAttribute('aria-selected', active ? 'true' : 'false');
        if (active) el.scrollIntoView({ block: 'nearest' });
    });
}

function runCommandAction(idx) {
    const modal = bootstrap.Modal.getInstance(document.getElementById('commandPaletteModal'));
    if (modal) modal.hide();
    const action = window._lastCmdList?.[idx];
    if (action) action.run();
}

document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && state.token) {
        e.preventDefault();
        openCommandPalette();
        return;
    }
    const paletteOpen = document.getElementById('commandPaletteModal')?.classList.contains('show');
    if (!paletteOpen) return;
    const list = window._lastCmdList || [];
    if (!list.length) return;
    if (e.key === 'ArrowDown') {
        e.preventDefault();
        _cmdSelectedIdx = (_cmdSelectedIdx + 1) % list.length;
        updateCmdSelection();
    } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        _cmdSelectedIdx = (_cmdSelectedIdx - 1 + list.length) % list.length;
        updateCmdSelection();
    } else if (e.key === 'Enter' && document.activeElement?.id === 'cmdSearchInput') {
        e.preventDefault();
        runCommandAction(_cmdSelectedIdx);
    }
});

// ── Lookups ─────────────────────────────────────────────────────────────────
async function loadLookups() {
    const [cRes, sRes, uRes] = await Promise.all([
        apiFetch('/api/classes'),
        apiFetch('/api/subjects'),
        apiFetch('/api/users').catch(() => ({ items: [] })),
    ]);
    state.classes = cRes.items || [];
    state.subjects = sRes.items || [];
    if (uRes.items) state.usersCache = uRes.items;
    populateClassSelects();
    populateSubjectSelects();
}

function classOptionLabel(c) {
    return `${c.class_name}${c.section ? ' — Sec ' + c.section : ''}${c.semester ? ' · Sem ' + c.semester : ''}`;
}

function populateClassSelects() {
    const opts = state.classes.map(c => `<option value="${c.id}">${escapeHtml(classOptionLabel(c))}</option>`).join('');
    ['scanClassId', 'regClassId', 'editStClassId', 'subModalClassId', 'manualClassId', 'ttClassId', 'notifClassId'].forEach(id => {
        const el = document.getElementById(id); if (el) el.innerHTML = opts || '<option value="">No classes</option>';
    });
    const allPlus = `<option value="">All Classes</option>` + opts;
    ['studentFilterClass', 'reportClassId', 'ttFilterClassId', 'remarkClassFilter'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            const prev = el.value;
            el.innerHTML = allPlus;
            if (prev && Array.from(el.options).some(o => o.value === prev)) el.value = prev;
        }
    });

    // Restore persistent Active Class across teacher/admin tools
    if (state.activeClassId && state.classes.some(c => String(c.id) === String(state.activeClassId))) {
        setActiveClass(state.activeClassId, false);
    }
}

function setActiveClass(classId, persist = true) {
    const cid = classId ? String(classId) : '';
    state.activeClassId = cid;
    if (persist) localStorage.setItem('tm_active_class_id', cid);
    if (!cid) return;
    ['scanClassId', 'manualClassId', 'regClassId'].forEach(id => {
        const el = document.getElementById(id);
        if (el && Array.from(el.options).some(o => o.value === cid)) el.value = cid;
    });
    populateSubjectSelects();
}

function populateSubjectSelects() {
    const subOpts = (cid) => {
        const list = cid ? state.subjects.filter(s => String(s.class_id) === String(cid)) : state.subjects;
        const final = list.length ? list : state.subjects;
        return final.map(s => `<option value="${s.id}">${escapeHtml(s.subject_name)} (${escapeHtml(s.subject_code || '-')})</option>`).join('');
    };
    document.getElementById('scanSubjectId').innerHTML = `<option value="">-- General --</option>` + subOpts(document.getElementById('scanClassId').value);
    document.getElementById('manualSubjectId').innerHTML = `<option value="">-- General --</option>` + subOpts(document.getElementById('manualClassId').value);
    document.getElementById('ttSubjectId').innerHTML = subOpts(document.getElementById('ttClassId').value);
}

document.getElementById('scanClassId').addEventListener('change', () => { setActiveClass(document.getElementById('scanClassId').value); loadTodayClassAttendance(); });
document.getElementById('manualClassId').addEventListener('change', () => { setActiveClass(document.getElementById('manualClassId').value); loadManualAttendanceList(); });
document.getElementById('manualSubjectId').addEventListener('change', () => { if (!document.getElementById('subtab-att-manual').classList.contains('d-none')) loadManualAttendanceList(); });
document.getElementById('manualDate').addEventListener('change', () => { if (!document.getElementById('subtab-att-manual').classList.contains('d-none')) loadManualAttendanceList(); });
document.getElementById('ttClassId').addEventListener('change', populateSubjectSelects);

// 75% Attendance Goal dashed reference line plugin for Chart.js bar charts
const threshold75Plugin = {
    id: 'threshold75Line',
    afterDatasetsDraw(chart) {
        const yScale = chart.scales?.y;
        const { ctx, chartArea } = chart;
        if (!yScale || !chartArea || yScale.max < 75) return;
        const y = yScale.getPixelForValue(75);
        ctx.save();
        ctx.strokeStyle = 'rgba(225, 29, 72, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(chartArea.left, y);
        ctx.lineTo(chartArea.right, y);
        ctx.stroke();
        ctx.fillStyle = '#e11d48';
        ctx.font = '600 10px Plus Jakarta Sans, sans-serif';
        ctx.fillText('75%', chartArea.right - 24, y - 5);
        ctx.restore();
    },
};

function formatShortDate(iso) {
    if (!iso) return '';
    const d = new Date(String(iso) + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function setTrendMode(mode) {
    state.trendMode = mode === 'pct' ? 'pct' : 'count';
    document.getElementById('trendModeCountBtn')?.classList.toggle('active', state.trendMode === 'count');
    document.getElementById('trendModePctBtn')?.classList.toggle('active', state.trendMode === 'pct');
    if (state.lastAnalytics) renderTrendChart(state.lastAnalytics);
}

function renderTrendChart(analytics) {
    if (typeof Chart === 'undefined') return;
    const trendCtx = document.getElementById('trendChart');
    if (!trendCtx) return;
    if (state.charts.trend) state.charts.trend.destroy();
    const trend = analytics.daily_trend || [];
    const labels = trend.map(d => formatShortDate(d.date));
    const isPct = state.trendMode === 'pct';
    state.charts.trend = new Chart(trendCtx, {
        type: 'line',
        data: {
            labels,
            datasets: isPct
                ? [{
                    label: 'Present Rate %',
                    data: trend.map(d => {
                        const tot = (d.present || 0) + (d.absent || 0) + (d.late || 0);
                        return tot ? Math.round((d.present / tot) * 100) : 0;
                    }),
                    borderColor: '#1a2859',
                    backgroundColor: 'rgba(26,40,89,0.12)',
                    fill: true,
                    tension: 0.35,
                    pointRadius: 3,
                }]
                : [
                    { label: 'Present', data: trend.map(d => d.present), borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.14)', fill: true, tension: 0.35, pointRadius: 3 },
                    { label: 'Absent', data: trend.map(d => d.absent), borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.08)', fill: false, tension: 0.35, pointRadius: 3 },
                ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'top' } },
            scales: { y: { beginAtZero: true, max: isPct ? 100 : undefined, ticks: { precision: 0 } } },
        },
    });
}

// ── Dashboard ───────────────────────────────────────────────────────────────
async function loadDashboard() {
    document.getElementById('dashWelcomeName').textContent = state.user?.name || 'Teacher';
    document.getElementById('dashAvatar').textContent = getInitials(state.user?.name, 'T');
    try {
        const tp = state.user?.role === 'teacher' ? `?teacher_id=${state.user.id}` : '';
        const data = await apiFetch(`/api/dashboard/stats${tp}`);
        document.getElementById('statStudents').textContent = data.total_students ?? 0;
        document.getElementById('statClasses').textContent = data.total_classes ?? 0;
        document.getElementById('statAttendancePct').textContent = `${data.today_attendance_pct ?? 0}%`;
        document.getElementById('statScans').textContent = data.today_face_scans ?? 0;

        const stBadge = document.getElementById('studentsCountBadge');
        if (stBadge) {
            stBadge.textContent = data.total_students ?? 0;
            stBadge.classList.toggle('d-none', !(data.total_students > 0));
        }
        const badge = document.getElementById('pendingLeavesBadge');
        if (data.pending_leaves_count > 0) { badge.textContent = data.pending_leaves_count; badge.classList.remove('d-none'); }
        else badge.classList.add('d-none');

        document.getElementById('dashboardScheduleBody').innerHTML = (data.schedule || []).map(row => `
            <tr><td class="fw-semibold">${escapeHtml(row.subject_name)}</td><td><span class="code-pill">${escapeHtml(row.subject_code || '-')}</span></td>
            <td>${escapeHtml(row.class_name)} ${escapeHtml(row.section || '')}</td>
            <td class="text-end text-nowrap">
                <button type="button" class="btn btn-sm btn-outline-success rounded-pill px-2 me-1" onclick="quickScan(${row.class_id}, ${row.subject_id || 'null'})" title="AI Face Scan"><i class="fas fa-camera me-1"></i>Scan</button>
                <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill px-2" onclick="quickManual(${row.class_id}, ${row.subject_id || 'null'})" title="Manual Roll Call"><i class="fas fa-clipboard-check"></i></button>
            </td></tr>
        `).join('') || '<tr><td colspan="4">' + renderEmptyState('fa-book-open', 'No classes assigned yet') + '</td></tr>';

        const recentBox = document.getElementById('dashboardRecentList');
        if (recentBox) {
            recentBox.innerHTML = (data.recent_scans || []).map(r => `
                <div class="d-flex align-items-center justify-content-between gap-2 p-2 rounded-3 bg-light border mb-2">
                    <div class="d-flex align-items-center gap-2 min-width-0">
                        <span class="avatar-thumb" style="width:32px;height:32px;font-size:11px;">${escapeHtml(getInitials(r.student_name, 'S'))}</span>
                        <div class="overflow-hidden">
                            <div class="fw-semibold small text-truncate">${escapeHtml(r.student_name)}</div>
                            <div class="text-muted text-truncate" style="font-size:12px;">${escapeHtml(r.class_name || '-')} ${escapeHtml(r.section || '')} · ${escapeHtml(formatTime12h(r.attendance_time))}</div>
                        </div>
                    </div>
                    ${statusBadge(r.status)}
                </div>
            `).join('') || renderEmptyState('fa-camera', 'No scans recorded today');
        }

        await loadAnalyticsCharts();
    } catch (err) {
        showToast('Dashboard error: ' + err.message, 'error');
        document.getElementById('dashboardScheduleBody').innerHTML = `<tr><td colspan="4">${renderErrorState('Could not load dashboard data', 'loadDashboard()')}</td></tr>`;
        const recentBox = document.getElementById('dashboardRecentList');
        if (recentBox) recentBox.innerHTML = renderErrorState('Could not load recent scans', 'loadDashboard()');
    }
}

async function loadAnalyticsCharts(filterOpts = null) {
    if (typeof Chart === 'undefined') return;
    try {
        const params = new URLSearchParams();
        if (state.user?.role === 'teacher') params.set('teacher_id', state.user.id);
        if (filterOpts?.class_id) params.set('class_id', filterOpts.class_id);
        if (filterOpts?.date_from) params.set('date_from', filterOpts.date_from);
        if (filterOpts?.date_to) params.set('date_to', filterOpts.date_to);
        const qs = params.toString() ? `?${params.toString()}` : '';
        const analytics = await apiFetch(`/api/dashboard/analytics${qs}`);
        state.lastAnalytics = analytics;

        if (!filterOpts) {
            renderTrendChart(analytics);
            const statusCtx = document.getElementById('statusChart');
            if (statusCtx) {
                if (state.charts.status) state.charts.status.destroy();
                const sb = analytics.status_breakdown || {};
                state.charts.status = new Chart(statusCtx, {
                    type: 'doughnut',
                    data: {
                        labels: ['Present', 'Absent', 'Late', 'Excused'],
                        datasets: [{ data: [sb.Present || 0, sb.Absent || 0, sb.Late || 0, sb.Excused || 0], backgroundColor: ['#10b981', '#ef4444', '#f59e0b', '#0284c7'], borderWidth: 0 }],
                    },
                    options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { position: 'bottom' } } },
                });
            }
        }

        const classCtx = document.getElementById('classRateChart');
        if (classCtx) {
            if (state.charts.classRate) state.charts.classRate.destroy();
            state.charts.classRate = new Chart(classCtx, {
                type: 'bar',
                data: {
                    labels: analytics.class_rates.map(c => c.label),
                    datasets: [{
                        label: 'Attendance %',
                        data: analytics.class_rates.map(c => c.pct),
                        backgroundColor: analytics.class_rates.map(c => c.pct >= 75 ? '#10b981' : '#e11d48'),
                        borderRadius: 8,
                    }],
                },
                plugins: [threshold75Plugin],
                options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } },
            });
        }
    } catch (err) { console.error('Analytics load error:', err); }
}

function quickManual(classId, subjectId) {
    openHubSubtab('attendance-hub', 'att-manual');
    if (classId) document.getElementById('manualClassId').value = String(classId);
    populateSubjectSelects();
    if (subjectId) document.getElementById('manualSubjectId').value = String(subjectId);
    loadManualAttendanceList();
}

function quickScan(classId, subjectId) {
    switchView('attendance-hub');
    if (classId) document.getElementById('scanClassId').value = String(classId);
    populateSubjectSelects();
    if (subjectId) document.getElementById('scanSubjectId').value = String(subjectId);
    loadTodayClassAttendance();
}

// ── Scanner (Drag & Drop + Webcam + RTSP) ───────────────────────────────────
const videoEl = document.getElementById('cameraVideo');
const resultImgEl = document.getElementById('scanResultImg');
const placeholderEl = document.getElementById('cameraPlaceholder');
const dropzone = document.getElementById('dropzoneArea');

['dragenter', 'dragover'].forEach(evt => dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.add('dragover'); }));
['dragleave', 'drop'].forEach(evt => dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.remove('dragover'); }));
dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) readAndScanFile(file);
});

document.getElementById('uploadScanInput').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) readAndScanFile(file);
    e.target.value = '';
});
document.getElementById('mobileCameraInput')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) readAndScanFile(file);
    e.target.value = '';
});

function previewSelectedImage(inputEl, previewId) {
    const img = document.getElementById(previewId);
    if (!img) return;
    const file = inputEl?.files?.[0];
    if (!file) { img.classList.add('d-none'); img.src = ''; return; }
    const reader = new FileReader();
    reader.onload = () => { img.src = reader.result; img.classList.remove('d-none'); };
    reader.readAsDataURL(file);
}

function readAndScanFile(file) {
    const reader = new FileReader();
    reader.onload = () => runBase64Scan(reader.result);
    reader.readAsDataURL(file);
}

function setScanBusy(isBusy) {
    const ov = document.getElementById('scanProcessingOverlay');
    if (ov) ov.classList.toggle('d-none', !isBusy);
}

function clearScanResult() {
    resultImgEl.classList.add('d-none');
    resultImgEl.src = '';
    if (!state.cameraStream) placeholderEl.classList.remove('d-none');
    document.getElementById('scanDetectedCount').textContent = '0';
    document.getElementById('scanRecognizedCount').textContent = '0';
    document.getElementById('scanUnknownCount').textContent = '0';
    document.getElementById('scanMatchRate').textContent = '0%';
    document.getElementById('scanStatusMsg').textContent = 'Ready to scan. Select a class and upload or capture a photo.';
    document.getElementById('recognizedChipsList').innerHTML = '';
}

document.getElementById('startCamBtn').addEventListener('click', () => state.cameraStream ? stopCamera() : startCamera());
document.getElementById('flipCamBtn').addEventListener('click', async () => { state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment'; await startCamera(); });

async function startCamera() {
    stopCamera();
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: state.facingMode, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        state.cameraStream = stream; videoEl.srcObject = stream;
        videoEl.classList.remove('d-none'); resultImgEl.classList.add('d-none'); placeholderEl.classList.add('d-none');
        document.getElementById('captureScanBtn').disabled = false;
        document.getElementById('flipCamBtn').classList.remove('d-none');
        document.getElementById('startCamBtn').innerHTML = '<i class="fas fa-stop me-1"></i>Stop Camera';
    } catch (err) { showToast('Camera unavailable: ' + err.message, 'error'); }
}

function stopCamera() {
    if (state.cameraStream) { state.cameraStream.getTracks().forEach(t => t.stop()); state.cameraStream = null; }
    videoEl.srcObject = null; videoEl.classList.add('d-none');
    document.getElementById('captureScanBtn').disabled = true;
    document.getElementById('flipCamBtn').classList.add('d-none');
    document.getElementById('startCamBtn').innerHTML = '<i class="fas fa-video me-1"></i>Start Camera';
}

document.getElementById('captureScanBtn').addEventListener('click', async () => {
    if (!state.cameraStream) return;
    const c = document.createElement('canvas'); c.width = videoEl.videoWidth || 1280; c.height = videoEl.videoHeight || 720;
    c.getContext('2d').drawImage(videoEl, 0, 0, c.width, c.height);
    await runBase64Scan(c.toDataURL('image/jpeg', 0.92));
});

document.getElementById('rtspScanBtn').addEventListener('click', async () => {
    const rtspUrl = document.getElementById('rtspUrlInput').value.trim();
    if (!rtspUrl) return showToast('Enter an RTSP stream URL first.', 'error');
    document.getElementById('scanStatusMsg').textContent = 'Scanning RTSP CCTV stream...';
    setScanBusy(true);
    try {
        const res = await apiFetch('/api/classroom_face_scan/rtsp', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                rtsp_url: rtspUrl, class_id: parseIntOrNull(document.getElementById('scanClassId').value),
                subject_id: parseIntOrNull(document.getElementById('scanSubjectId').value),
                teacher_id: state.user?.id || null, save_attendance: document.getElementById('saveAttendanceToggle').checked,
            }),
        });
        renderScanResult(res);
    } catch (err) {
        showToast(err.message, 'error');
        document.getElementById('scanStatusMsg').textContent = err.message;
    } finally {
        setScanBusy(false);
    }
});

async function runBase64Scan(base64Img) {
    document.getElementById('scanStatusMsg').textContent = 'Detecting & matching faces...';
    setScanBusy(true);
    try {
        const res = await apiFetch('/api/classroom_face_scan', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                image: base64Img, class_id: parseIntOrNull(document.getElementById('scanClassId').value),
                subject_id: parseIntOrNull(document.getElementById('scanSubjectId').value),
                teacher_id: state.user?.id || null, save_attendance: document.getElementById('saveAttendanceToggle').checked,
            }),
        });
        renderScanResult(res);
        showToast(`Recognized ${res.recognized_count}/${res.detected_count} faces!`);
    } catch (err) {
        showToast(err.message, 'error');
        document.getElementById('scanStatusMsg').textContent = err.message;
    } finally {
        setScanBusy(false);
    }
}

function renderScanResult(res) {
    const det = res.detected_count ?? 0;
    const rec = res.recognized_count ?? 0;
    const unk = Math.max(0, det - rec);
    const rate = det > 0 ? Math.round((rec / det) * 100) : 0;

    document.getElementById('scanDetectedCount').textContent = det;
    document.getElementById('scanRecognizedCount').textContent = rec;
    document.getElementById('scanUnknownCount').textContent = unk;
    document.getElementById('scanMatchRate').textContent = `${rate}%`;
    document.getElementById('scanStatusMsg').textContent = res.message || 'Scan complete.';
    const revBtn = document.getElementById('reviewUnmatchedBtn');
    if (revBtn) revBtn.classList.toggle('d-none', unk === 0);

    if (res.annotated_image) { resultImgEl.src = res.annotated_image; resultImgEl.classList.remove('d-none'); videoEl.classList.add('d-none'); placeholderEl.classList.add('d-none'); }
    document.getElementById('recognizedChipsList').innerHTML = (res.recognized_students || []).map(s => `
        <div class="student-chip" ${s.student_id || s.id ? `onclick="openStudentQuickView(${s.student_id || s.id})"` : ''}>
            <div><div class="fw-bold small">${escapeHtml(s.name)}</div><div class="text-muted mono" style="font-size:11px;">${escapeHtml(s.enrollment)}</div></div>
            <span class="badge bg-success">${s.confidence_pct ?? Math.round((s.similarity || 0) * 100)}%</span>
        </div>
    `).join('') || '<div class="text-muted small py-2">No registered students matched.</div>';
    loadTodayClassAttendance();

    if (rec > 0) speakGuidance(`Recognized ${rec} out of ${det} faces. Attendance marked.`);
    else if (det > 0) speakGuidance(`Detected ${det} faces, but no registered students matched.`);
    else speakGuidance('No faces detected in the image.');
}

async function loadTodayClassAttendance() {
    const cid = document.getElementById('scanClassId').value;
    const tbody = document.getElementById('scanTodayBody');
    if (!cid) return (tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">Select a class</td></tr>');
    try {
        const res = await apiFetch(`/api/attendance/today/${cid}`);
        tbody.innerHTML = (res.records || []).map(r => `
            <tr><td><span class="code-pill">${escapeHtml(r.enrollment)}</span></td><td class="fw-semibold">${escapeHtml(r.name)}</td>
            <td>${escapeHtml(formatTime12h(r.attendance_time))}</td><td>${r.confidence_score ? (Number(r.confidence_score) * 100).toFixed(1) + '%' : '-'}</td>
            <td>${statusBadge(r.status)}</td></tr>
        `).join('') || '<tr><td colspan="5">' + renderEmptyState('fa-users', 'No attendance recorded today', 'Upload or capture a classroom photo to begin.') + '</td></tr>';
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center text-danger py-3">${escapeHtml(err.message)}</td></tr>`;
    }
}

// ── Manual Roll Call (Pre-fills Saved Status + Single-Transaction Bulk + Undo) ──
async function loadManualAttendanceList() {
    const cid = document.getElementById('manualClassId').value;
    const sid = document.getElementById('manualSubjectId').value;
    const dt = document.getElementById('manualDate').value || getLocalISODate();
    try {
        const p = new URLSearchParams();
        if (cid) p.set('class_id', cid);
        if (sid) p.set('subject_id', sid);
        p.set('attendance_date', dt);
        const res = await apiFetch(`/api/attendance/manual/sheet?${p.toString()}`);
        state.manualStudents = res.students || [];
        state.manualStatusMap = {};
        state.manualStudents.forEach(s => {
            if (s.existing_status) state.manualStatusMap[s.id] = s.existing_status;
        });
        filterManualRows();
        updateManualCounters();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function filterManualRows() {
    const q = (document.getElementById('manualSearchInput')?.value || '').trim().toLowerCase();
    const list = state.manualStudents.filter(s => !q || s.name.toLowerCase().includes(q) || s.enrollment.toLowerCase().includes(q));
    document.getElementById('manualAttBody').innerHTML = list.map(s => {
        const st = state.manualStatusMap[s.id] || '';
        const btn = (val, cls) => `<button type="button" class="btn btn-outline-${cls} ${st === val ? 'active' : ''}" onclick="saveManual(${s.id},'${val}',this)">${val}</button>`;
        return `<tr><td><span class="code-pill">${escapeHtml(s.enrollment)}</span></td>
            <td class="fw-semibold"><div class="d-flex align-items-center gap-2"><span class="avatar-thumb" style="width:32px;height:32px;font-size:11px;">${escapeHtml(getInitials(s.name, 'S'))}</span>${escapeHtml(s.name)}</div></td>
            <td><div class="btn-group btn-group-sm flex-wrap" role="group">
                ${btn('Present', 'success')}${btn('Absent', 'danger')}${btn('Late', 'warning')}${btn('Excused', 'info')}
            </div></td></tr>`;
    }).join('') || '<tr><td colspan="3">' + renderEmptyState('fa-users', 'No students found for this class') + '</td></tr>';
}

function updateManualCounters() {
    const counts = { Present: 0, Absent: 0, Late: 0, Excused: 0 };
    Object.values(state.manualStatusMap).forEach(st => { if (counts[st] !== undefined) counts[st] += 1; });
    const marked = Object.values(counts).reduce((a, b) => a + b, 0);
    const total = state.manualStudents.length;
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('manualCountProgress', `Marked: ${marked} / ${total}${total > marked ? ` (${total - marked} left)` : ''}`);
    setTxt('manualCountPresent', `Present: ${counts.Present}`);
    setTxt('manualCountAbsent', `Absent: ${counts.Absent}`);
    setTxt('manualCountLate', `Late: ${counts.Late}`);
    setTxt('manualCountExcused', `Excused: ${counts.Excused}`);
}

async function saveManual(studentId, status, btnEl) {
    try {
        await apiFetch('/api/attendance/manual', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                student_id: studentId, class_id: parseIntOrNull(document.getElementById('manualClassId').value),
                subject_id: parseIntOrNull(document.getElementById('manualSubjectId').value),
                teacher_id: state.user?.id || null, attendance_date: document.getElementById('manualDate').value || getLocalISODate(), status,
            }),
        });
        state.manualStatusMap[studentId] = status;
        if (btnEl) {
            btnEl.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('active'));
            btnEl.classList.add('active');
        }
        updateManualCounters();
        showToast(`Marked ${status}`);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function bulkMarkManual(status) {
    if (!state.manualStudents.length) return showToast('No students loaded yet.', 'info');
    const okConfirm = await confirmDialog({
        title: `Mark All ${status}?`,
        message: `This will mark all ${state.manualStudents.length} students as ${status} in one save. You can Undo right after.`,
        confirmLabel: `Mark All ${status}`,
        variant: status === 'Absent' ? 'danger' : 'success',
    });
    if (!okConfirm) return;
    state.manualPrevSnapshot = { ...state.manualStatusMap };
    const entries = state.manualStudents.map(s => ({ student_id: s.id, status }));
    try {
        const res = await apiFetch('/api/attendance/manual/bulk', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                class_id: parseIntOrNull(document.getElementById('manualClassId').value),
                subject_id: parseIntOrNull(document.getElementById('manualSubjectId').value),
                teacher_id: state.user?.id || null,
                attendance_date: document.getElementById('manualDate').value || getLocalISODate(),
                entries,
            }),
        });
        state.manualStudents.forEach(s => { state.manualStatusMap[s.id] = status; });
        document.getElementById('manualUndoBulkBtn')?.classList.remove('d-none');
        filterManualRows();
        updateManualCounters();
        showToast(res.message || `Marked ${entries.length} students as ${status}!`);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function undoBulkManual() {
    if (!state.manualPrevSnapshot) return;
    const prev = state.manualPrevSnapshot;
    const entries = Object.entries(prev).map(([sid, st]) => ({ student_id: parseInt(sid, 10), status: st }));
    if (entries.length) {
        try {
            await apiFetch('/api/attendance/manual/bulk', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    class_id: parseIntOrNull(document.getElementById('manualClassId').value),
                    subject_id: parseIntOrNull(document.getElementById('manualSubjectId').value),
                    teacher_id: state.user?.id || null,
                    attendance_date: document.getElementById('manualDate').value || getLocalISODate(),
                    entries,
                }),
            });
        } catch (err) {
            return showToast('Undo failed: ' + err.message, 'error');
        }
    }
    state.manualStatusMap = { ...prev };
    state.manualPrevSnapshot = null;
    document.getElementById('manualUndoBulkBtn')?.classList.add('d-none');
    filterManualRows();
    updateManualCounters();
    showToast('Restored previous attendance status', 'info');
}

// ── Students, Classes, Subjects & Timetable (Class-First Drill-Down) ───────
function isFaceEnrolled(s) {
    return s.face_scan_status === 'SCANNED' || s.face_scan_status === 'DONE';
}

function setFaceFilter(mode, btnEl) {
    state.faceFilter = mode;
    state.studentPage = 1;
    document.querySelectorAll('[data-face-filter]').forEach(b => b.classList.toggle('active', b === btnEl));
    renderStudentsTable();
}

function showClassesDirectory() {
    state.rosterMode = 'directory';
    document.getElementById('studentsClassesDirectory').classList.remove('d-none');
    document.getElementById('studentsRosterView').classList.add('d-none');
    const resEl = document.getElementById('globalStudentResults');
    if (resEl) resEl.classList.add('d-none');
    renderClassCardsDirectory();
}

function openClassRoster(classId) {
    state.rosterMode = 'roster';
    state.studentPage = 1;
    state.faceFilter = 'all';
    document.querySelectorAll('[data-face-filter]').forEach(b => b.classList.toggle('active', b.dataset.faceFilter === 'all'));
    const searchEl = document.getElementById('studentSearchInput');
    if (searchEl) searchEl.value = '';
    const sel = document.getElementById('studentFilterClass');
    if (sel) sel.value = classId ? String(classId) : '';
    if (classId) setActiveClass(classId, true);

    document.getElementById('studentsClassesDirectory').classList.add('d-none');
    document.getElementById('studentsRosterView').classList.remove('d-none');
    filterRosterFromCache();
}

function scanActiveRosterClass() {
    const cid = document.getElementById('studentFilterClass').value || state.activeClassId;
    if (cid) setActiveClass(cid, true);
    quickScan(cid ? parseInt(cid, 10) : null, null);
}

function renderClassCardsDirectory() {
    const grid = document.getElementById('classCardsGrid');
    if (!grid) return;
    const all = state.allStudentsCache || [];
    const totalPending = all.filter(s => !isFaceEnrolled(s)).length;

    const elClasses = document.getElementById('dirTotalClassesPill');
    const elStudents = document.getElementById('dirTotalStudentsPill');
    const elPending = document.getElementById('dirPendingFacesPill');
    if (elClasses) elClasses.textContent = `${state.classes.length} Classes`;
    if (elStudents) elStudents.textContent = `${all.length} Students`;
    if (elPending) {
        elPending.textContent = `${totalPending} Face Pending`;
        elPending.classList.toggle('d-none', totalPending === 0);
    }

    if (!state.classes.length) {
        grid.innerHTML = `<div class="card-clean p-4 text-center text-muted" style="grid-column:1/-1;">
            <i class="fas fa-chalkboard fa-2x opacity-50 mb-2"></i>
            <div class="fw-semibold">No classes added yet</div>
            <div class="small">Switch to Classes &amp; Subjects to create your first class.</div>
        </div>`;
        return;
    }

    grid.innerHTML = state.classes.map(c => {
        const list = all.filter(s => String(s.class_id) === String(c.id));
        const enrolled = list.filter(isFaceEnrolled).length;
        const pct = list.length ? Math.round((enrolled / list.length) * 100) : 0;
        const pending = list.length - enrolled;
        const isActive = String(state.activeClassId) === String(c.id);
        const initials = (c.class_name || 'CL').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'CL';
        const label = `${c.class_name}${c.section ? ' - ' + c.section : ''}`;
        return `
            <div class="class-dir-card ${isActive ? 'is-active-class' : ''}" role="button" tabindex="0" onclick="openClassRoster(${c.id})">
                <div>
                    <div class="class-dir-meta mb-2">
                        <div class="d-flex align-items-center gap-2 min-width-0">
                            <span class="class-dir-icon">${escapeHtml(initials)}</span>
                            <div class="overflow-hidden">
                                <div class="fw-bold text-truncate">${escapeHtml(label)}</div>
                                <div class="small text-muted">${c.semester ? `Semester ${escapeHtml(c.semester)}` : 'Active Class'}</div>
                            </div>
                        </div>
                        ${isActive ? '<span class="badge bg-primary-subtle text-primary rounded-pill" style="font-size:10px;">LAST USED</span>' : ''}
                    </div>
                    <div class="d-flex justify-content-between align-items-center small mb-1 mt-3">
                        <span class="fw-semibold"><i class="fas fa-users text-primary me-1"></i>${list.length} Students</span>
                        <span class="${pending > 0 ? 'text-warning-emphasis' : 'text-success'} fw-semibold">${enrolled}/${list.length} Face Ready</span>
                    </div>
                    <div class="progress-slim"><div class="h-100 ${pct >= 80 ? 'bg-success' : pct >= 40 ? 'bg-warning' : 'bg-danger'}" style="width:${pct}%"></div></div>
                </div>
                <div class="d-flex gap-2 pt-1" onclick="event.stopPropagation()">
                    <button type="button" class="btn btn-sm btn-primary rounded-pill flex-grow-1 fw-semibold" onclick="openClassRoster(${c.id})">
                        <i class="fas fa-folder-open me-1"></i>View Students
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-success rounded-pill px-3 fw-semibold" onclick="quickScan(${c.id}, null)" title="AI Scan this class">
                        <i class="fas fa-camera"></i>
                    </button>
                </div>
            </div>`;
    }).join('');
}

function onGlobalStudentSearch(raw) {
    const q = (raw || '').trim().toLowerCase();
    const box = document.getElementById('globalStudentResults');
    if (!box) return;
    if (q.length < 2) {
        box.classList.add('d-none');
        box.innerHTML = '';
        return;
    }
    const matches = (state.allStudentsCache || [])
        .filter(s => String(s.name || '').toLowerCase().includes(q) || String(s.enrollment || '').toLowerCase().includes(q))
        .slice(0, 8);
    box.classList.remove('d-none');
    box.innerHTML = matches.length ? matches.map(s => `
        <div class="global-search-item" role="button" tabindex="0" onclick="document.getElementById('globalStudentResults').classList.add('d-none'); openStudentQuickView(${s.id});">
            <div class="d-flex align-items-center gap-2 min-width-0">
                <span class="avatar-thumb" style="width:30px;height:30px;font-size:11px;">${escapeHtml(getInitials(s.name, 'S'))}</span>
                <div class="overflow-hidden">
                    <div class="fw-semibold small text-truncate">${escapeHtml(s.name)}</div>
                    <div class="text-muted mono" style="font-size:10.5px;">${escapeHtml(s.enrollment)} · ${escapeHtml(s.class_name || '-')} ${escapeHtml(s.section || '')}</div>
                </div>
            </div>
            <i class="fas fa-arrow-right small opacity-50"></i>
        </div>
    `).join('') : '<div class="text-center text-muted small py-2">No matching student found</div>';
}

document.addEventListener('click', (e) => {
    const wrap = e.target.closest('.global-search-wrap');
    if (!wrap) {
        const box = document.getElementById('globalStudentResults');
        if (box) box.classList.add('d-none');
    }
});

function filterRosterFromCache() {
    const cid = document.getElementById('studentFilterClass').value;
    state.students = cid
        ? (state.allStudentsCache || []).filter(s => String(s.class_id) === String(cid))
        : (state.allStudentsCache || []).slice();
    const metaEl = document.getElementById('rosterClassMeta');
    if (metaEl) {
        const enr = state.students.filter(isFaceEnrolled).length;
        metaEl.textContent = `${state.students.length} students · ${enr} face ready`;
    }
    renderStudentsTable();
}

async function loadStudents() {
    try {
        const res = await apiFetch('/api/students');
        state.allStudentsCache = res.students || [];
        if (state.rosterMode === 'roster') {
            filterRosterFromCache();
        } else {
            showClassesDirectory();
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderStudentsTable() {
    const term = document.getElementById('studentSearchInput').value.trim().toLowerCase();
    const sortBy = document.getElementById('studentSortSelect')?.value || 'name';

    let list = state.students.filter(s => {
        const ok = isFaceEnrolled(s);
        if (state.faceFilter === 'enrolled' && !ok) return false;
        if (state.faceFilter === 'pending' && ok) return false;
        return !term || String(s.name || '').toLowerCase().includes(term) || String(s.enrollment || '').toLowerCase().includes(term);
    });

    list.sort((a, b) => {
        if (sortBy === 'enrollment') return String(a.enrollment || '').localeCompare(String(b.enrollment || ''));
        if (sortBy === 'pending') return Number(isFaceEnrolled(a)) - Number(isFaceEnrolled(b)) || String(a.name || '').localeCompare(String(b.name || ''));
        return String(a.name || '').localeCompare(String(b.name || ''));
    });

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / state.studentPageSize));
    if (state.studentPage > totalPages) state.studentPage = totalPages;
    if (state.studentPage < 1) state.studentPage = 1;
    const start = (state.studentPage - 1) * state.studentPageSize;
    const pageRows = list.slice(start, start + state.studentPageSize);

    const sumEl = document.getElementById('studentsFilterSummary');
    if (sumEl) sumEl.textContent = `${total} of ${state.students.length}`;

    document.getElementById('studentsTableBody').innerHTML = pageRows.map(s => {
        const av = s.image_path ? `<img src="/uploads/${encodeURIComponent(s.image_path)}" class="avatar-thumb me-2" alt="${escapeHtml(s.name)}" onerror="this.style.display='none'">`
            : `<span class="avatar-thumb me-2">${escapeHtml(getInitials(s.name, 'S'))}</span>`;
        const actions = renderRowActionsMenu([
            { label: 'Quick View', icon: 'fa-eye', onclick: `openStudentQuickView(${s.id})` },
            { label: 'Edit / Face Photo', icon: 'fa-pen', iconCls: 'text-success', onclick: `openEditStudentModal(${s.id})` },
            'divider',
            { label: 'Delete Student', icon: 'fa-trash', danger: true, onclick: `deleteStudent(${s.id})` },
        ]);
        return `<tr><td><div class="d-flex align-items-center" role="button" tabindex="0" onclick="openStudentQuickView(${s.id})">${av}<span class="fw-semibold text-primary">${escapeHtml(s.name)}</span></div></td>
            <td><span class="code-pill">${escapeHtml(s.enrollment)}</span></td><td>${escapeHtml(s.class_name || '-')} ${escapeHtml(s.section || '')}</td>
            <td>${statusBadge(s.face_scan_status || 'NOT SCANNED')}</td>
            <td class="small text-muted">${escapeHtml(s.last_scan_date || '-')} ${escapeHtml(s.last_scan_time ? formatTime12h(s.last_scan_time) : '')}</td>
            <td class="text-end">${actions}</td></tr>`;
    }).join('') || '<tr><td colspan="6">' + renderEmptyState('fa-user-graduate', 'No students match this filter') + '</td></tr>';

    const pagEl = document.getElementById('studentsPagination');
    if (pagEl) {
        const end = Math.min(total, start + state.studentPageSize);
        pagEl.innerHTML = total === 0 ? '' : `
            <div class="small text-muted">Showing <strong>${start + 1}–${end}</strong> of <strong>${total}</strong> students</div>
            <div class="btn-group btn-group-sm">
                <button type="button" class="btn btn-outline-secondary" ${state.studentPage <= 1 ? 'disabled' : ''} onclick="state.studentPage--; renderStudentsTable();"><i class="fas fa-chevron-left me-1"></i>Prev</button>
                <span class="btn btn-light disabled fw-semibold">Page ${state.studentPage} / ${totalPages}</span>
                <button type="button" class="btn btn-outline-secondary" ${state.studentPage >= totalPages ? 'disabled' : ''} onclick="state.studentPage++; renderStudentsTable();">Next<i class="fas fa-chevron-right ms-1"></i></button>
            </div>`;
    }
}

document.getElementById('studentFilterClass').addEventListener('change', () => {
    const cid = document.getElementById('studentFilterClass').value;
    if (cid) setActiveClass(cid, true);
    state.studentPage = 1;
    filterRosterFromCache();
});
document.getElementById('studentSearchInput').addEventListener('input', () => { state.studentPage = 1; renderStudentsTable(); });

document.getElementById('registerStudentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('regError'); const btn = document.getElementById('regSubmitBtn');
    errEl.classList.add('d-none'); btn.disabled = true; btn.textContent = 'Encoding face...';
    try {
        const fd = new FormData();
        const enr = document.getElementById('regEnrollment').value.trim().toUpperCase();
        const pw = document.getElementById('regPassword').value.trim();
        fd.append('name', document.getElementById('regName').value.trim());
        fd.append('enrollment', enr);
        fd.append('class_id', document.getElementById('regClassId').value);
        if (document.getElementById('regEmail').value.trim()) fd.append('email', document.getElementById('regEmail').value.trim());
        if (document.getElementById('regPhone').value.trim()) fd.append('phone', document.getElementById('regPhone').value.trim());
        if (pw) fd.append('password', pw);
        fd.append('image', document.getElementById('regImage').files[0]);
        await apiFetch('/api/students/register', { method: 'POST', body: fd });
        bootstrap.Modal.getInstance(document.getElementById('registerStudentModal')).hide();
        document.getElementById('registerStudentForm').reset();
        const prevImg = document.getElementById('regImagePreview');
        if (prevImg) { prevImg.classList.add('d-none'); prevImg.src = ''; }
        await loadStudents();
        showToast(`Student registered! Login: ${enr} / ${pw || 'student123'}`);
    } catch (err) { errEl.textContent = err.message; errEl.classList.remove('d-none'); }
    finally { btn.disabled = false; btn.textContent = 'Register & Encode Face'; }
});

function openEditStudentModal(studentId) {
    const st = (state.allStudentsCache || []).find(x => String(x.id) === String(studentId))
        || (state.students || []).find(x => String(x.id) === String(studentId))
        || (activeQuickStudent && String(activeQuickStudent.id) === String(studentId) ? activeQuickStudent : null);
    if (!st) return showToast('Student record not loaded yet.', 'error');
    populateClassSelects();
    document.getElementById('editStErr').classList.add('d-none');
    document.getElementById('editStudentForm').reset();
    document.getElementById('editStId').value = String(st.id);
    document.getElementById('editStName').value = st.name || '';
    document.getElementById('editStEnrollment').value = st.enrollment || '';
    document.getElementById('editStClassId').value = st.class_id ? String(st.class_id) : '';
    document.getElementById('editStEmail').value = st.email || '';
    document.getElementById('editStPhone').value = st.phone || '';
    const prev = document.getElementById('editStFacePreview');
    if (prev) {
        if (st.image_path) {
            prev.src = `/uploads/${encodeURIComponent(st.image_path)}`;
            prev.classList.remove('d-none');
        } else {
            prev.src = '';
            prev.classList.add('d-none');
        }
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById('editStudentModal')).show();
}

function openEditStudentFromQuickView() {
    if (!activeQuickStudent) return;
    const qvModal = bootstrap.Modal.getInstance(document.getElementById('studentQuickViewModal'));
    if (qvModal) qvModal.hide();
    setTimeout(() => openEditStudentModal(activeQuickStudent.id), 180);
}

document.getElementById('editStudentForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('editStErr');
    const btn = document.getElementById('editStSaveBtn');
    const id = document.getElementById('editStId').value;
    errEl.classList.add('d-none');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
        await apiFetch(`/api/students/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: document.getElementById('editStName').value.trim(),
                enrollment: document.getElementById('editStEnrollment').value.trim().toUpperCase(),
                class_id: parseIntOrNull(document.getElementById('editStClassId').value),
                email: document.getElementById('editStEmail').value.trim() || null,
                phone: document.getElementById('editStPhone').value.trim() || null,
            }),
        });
        const faceFile = document.getElementById('editStFaceFile')?.files?.[0];
        if (faceFile) {
            btn.textContent = 'Encoding face...';
            const fd = new FormData();
            fd.append('image', faceFile);
            await apiFetch(`/api/students/${id}/face`, { method: 'POST', body: fd });
        }
        bootstrap.Modal.getInstance(document.getElementById('editStudentModal'))?.hide();
        await loadStudents();
        showToast(faceFile ? 'Student updated & face re-enrolled!' : 'Student details updated!');
    } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Save Changes';
    }
});

async function deleteStudent(id) {
    const ok = await confirmDialog({
        title: 'Delete Student?',
        message: 'This permanently removes the student, their face biometric vector, and attendance links.',
        confirmLabel: 'Delete Permanently',
    });
    if (!ok) return;
    try { await apiFetch(`/api/students/${id}`, { method: 'DELETE' }); await loadStudents(); showToast('Student deleted', 'info'); }
    catch (err) { showToast(err.message, 'error'); }
}

// ── PHASE 4: CLASSES & SUBJECTS MASTER–DETAIL WORKSPACE ────────────────────
function getSortedClasses() {
    return [...state.classes].sort((a, b) =>
        String(a.class_name || '').localeCompare(String(b.class_name || '')) ||
        (parseInt(a.semester, 10) || 0) - (parseInt(b.semester, 10) || 0) ||
        String(a.section || '').localeCompare(String(b.section || ''))
    );
}

function renderAcademicsTables() {
    renderMasterClassesList();
    renderDetailSubjectsTable();
}

function selectMasterClass(classId) {
    state.selectedMasterClassId = classId ? String(classId) : '';
    renderMasterClassesList();
    renderDetailSubjectsTable();
}

function renderMasterClassesList() {
    const box = document.getElementById('classesMasterList');
    if (!box) return;
    const q = (document.getElementById('classesSearchInput')?.value || '').trim().toLowerCase();
    const sorted = getSortedClasses().filter(c =>
        !q || `${c.class_name} ${c.section || ''} ${c.semester || ''} ${c.code || ''}`.toLowerCase().includes(q)
    );
    const metaEl = document.getElementById('classesCountMeta');
    if (metaEl) metaEl.textContent = `${state.classes.length} class${state.classes.length === 1 ? '' : 'es'}`;

    if (!sorted.length) {
        box.innerHTML = renderEmptyState('fa-chalkboard', 'No classes found', 'Click "Add Class" to create one.');
        return;
    }

    box.innerHTML = sorted.map(c => {
        const active = String(state.selectedMasterClassId) === String(c.id);
        const stCount = c.student_count ?? (state.allStudentsCache || []).filter(s => String(s.class_id) === String(c.id)).length;
        const subCount = c.subject_count ?? state.subjects.filter(s => String(s.class_id) === String(c.id)).length;
        const title = `${c.class_name}${c.section ? ' · Sec ' + c.section : ''}`;
        const semBadge = c.semester ? `<span class="code-pill ms-1">Sem ${escapeHtml(c.semester)}</span>` : '';
        const menu = renderRowActionsMenu([
            { label: 'Edit Class', icon: 'fa-pen', onclick: `event.stopPropagation(); openClassModal(${c.id})` },
            { label: 'View Students', icon: 'fa-folder-open', onclick: `event.stopPropagation(); openHubSubtab('academics-hub','acad-students'); setTimeout(() => openClassRoster(${c.id}), 80);` },
            { label: 'Scan This Class', icon: 'fa-camera', iconCls: 'text-success', onclick: `event.stopPropagation(); quickScan(${c.id}, null)` },
            'divider',
            { label: 'Delete Class', icon: 'fa-trash', danger: true, onclick: `event.stopPropagation(); deleteClass(${c.id})` },
        ]);
        return `<div class="md-class-item ${active ? 'active' : ''}" role="button" tabindex="0" onclick="selectMasterClass('${c.id}')">
            <div class="min-width-0">
                <div class="fw-bold small d-flex flex-wrap align-items-center gap-1">${escapeHtml(title)}${semBadge}</div>
                <div class="md-class-meta">${stCount} student${stCount === 1 ? '' : 's'} · ${subCount} subject${subCount === 1 ? '' : 's'}</div>
            </div>
            <div onclick="event.stopPropagation()">${menu}</div>
        </div>`;
    }).join('');
}

function renderDetailSubjectsTable() {
    const tbody = document.getElementById('subjectsTableBody');
    if (!tbody) return;
    const classMap = new Map(state.classes.map(c => [String(c.id), c]));
    const selId = state.selectedMasterClassId;
    const selCls = selId ? classMap.get(String(selId)) : null;

    const titleEl = document.getElementById('subjectsPanelTitle');
    const metaEl = document.getElementById('subjectsCountMeta');
    const showAllBtn = document.getElementById('subjectsShowAllBtn');
    const classColHead = document.getElementById('subjClassColHead');
    if (titleEl) titleEl.textContent = selCls ? `Subjects · ${classOptionLabel(selCls)}` : 'All Subjects';
    if (showAllBtn) showAllBtn.classList.toggle('d-none', !selCls);
    if (classColHead) classColHead.classList.toggle('d-none', Boolean(selCls));

    const q = (document.getElementById('subjectsSearchInput')?.value || '').trim().toLowerCase();
    const list = state.subjects
        .filter(s => !selId || String(s.class_id) === String(selId))
        .filter(s => !q || `${s.subject_name} ${s.subject_code || ''} ${s.teacher_name || ''} ${s.class_name || ''}`.toLowerCase().includes(q))
        .sort((a, b) =>
            String(a.subject_name || '').localeCompare(String(b.subject_name || '')) ||
            String(a.class_name || '').localeCompare(String(b.class_name || ''))
        );

    if (metaEl) metaEl.textContent = `${list.length} subject${list.length === 1 ? '' : 's'}${selCls ? ' in selected class' : ' across all classes'}`;

    const colspan = selCls ? 4 : 5;
    tbody.innerHTML = list.map(s => {
        const clsObj = classMap.get(String(s.class_id));
        const sem = s.semester || clsObj?.semester || '';
        const clsLabel = `${s.class_name || '-'}${s.section ? ' - ' + s.section : ''}${sem ? ' · Sem ' + sem : ''}`;
        const actions = renderRowActionsMenu([
            { label: 'Edit Subject', icon: 'fa-pen', onclick: `openSubjectModal(${s.id})` },
            'divider',
            { label: 'Delete Subject', icon: 'fa-trash', danger: true, onclick: `deleteSubject(${s.id})` },
        ]);
        return `<tr>
            <td class="ps-3 fw-semibold">${escapeHtml(s.subject_name)}</td>
            <td><span class="code-pill">${escapeHtml(s.subject_code || '-')}</span></td>
            ${selCls ? '' : `<td class="small">${escapeHtml(clsLabel)}</td>`}
            <td class="small text-muted">${escapeHtml(s.teacher_name && s.teacher_name !== '-' ? s.teacher_name : 'Unassigned')}</td>
            <td class="text-end pe-3">${actions}</td>
        </tr>`;
    }).join('') || `<tr><td colspan="${colspan}">${renderEmptyState('fa-book-open', 'No subjects found', selCls ? 'Click "Add Subject" to assign one to this class.' : 'Try clearing your search or add a new subject.')}</td></tr>`;
}

function openClassModal(editId = null) {
    document.getElementById('clsModalErr').classList.add('d-none');
    document.getElementById('classModalForm').reset();
    document.getElementById('clsEditId').value = editId ? String(editId) : '';
    const titleEl = document.getElementById('classModalTitle');
    if (editId) {
        const c = state.classes.find(x => String(x.id) === String(editId));
        if (c) {
            document.getElementById('clsModalName').value = c.class_name || '';
            document.getElementById('clsModalSection').value = c.section || '';
            document.getElementById('clsModalSem').value = c.semester || '';
            document.getElementById('clsModalCode').value = c.code || '';
        }
        titleEl.textContent = 'Edit Class';
    } else {
        titleEl.textContent = 'Add Class';
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById('classModal')).show();
}

document.getElementById('classModalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('clsModalErr');
    const btn = document.getElementById('clsModalSaveBtn');
    errEl.classList.add('d-none');
    btn.disabled = true;
    const editId = document.getElementById('clsEditId').value;
    const payload = {
        class_name: document.getElementById('clsModalName').value.trim(),
        section: document.getElementById('clsModalSection').value.trim() || null,
        semester: document.getElementById('clsModalSem').value || null,
        code: document.getElementById('clsModalCode').value.trim() || null,
        teacher_id: state.user?.id || null,
    };
    try {
        await apiFetch(editId ? `/api/classes/${editId}` : '/api/classes', {
            method: editId ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        bootstrap.Modal.getInstance(document.getElementById('classModal')).hide();
        await loadLookups();
        renderAcademicsTables();
        showToast(editId ? 'Class updated!' : 'Class added!');
    } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false;
    }
});

async function deleteClass(id) {
    const c = state.classes.find(x => String(x.id) === String(id));
    const stCount = c?.student_count ?? 0;
    const ok = await confirmDialog({
        title: `Delete ${c ? classOptionLabel(c) : 'Class'}?`,
        message: stCount > 0
            ? `This class has ${stCount} active student(s). Deleting it unlinks those students and removes its subjects.`
            : 'Deleting this class removes its assigned subjects and timetable slots.',
        confirmLabel: 'Delete Class',
    });
    if (!ok) return;
    try {
        await apiFetch(`/api/classes/${id}`, { method: 'DELETE' });
        if (String(state.selectedMasterClassId) === String(id)) state.selectedMasterClassId = '';
        await loadLookups();
        renderAcademicsTables();
        showToast('Class deleted', 'info');
    } catch (err) { showToast(err.message, 'error'); }
}

function populateTeacherSelect(selectId, selectedId = null) {
    const el = document.getElementById(selectId);
    if (!el) return;
    const teachers = (state.usersCache || []).filter(u => u.role === 'teacher' || u.role === 'admin');
    el.innerHTML = `<option value="">— Unassigned —</option>` + teachers.map(u =>
        `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(u.role)})</option>`
    ).join('');
    if (selectedId) el.value = String(selectedId);
}

function openSubjectModal(editId = null) {
    document.getElementById('subModalErr').classList.add('d-none');
    document.getElementById('subjectModalForm').reset();
    populateClassSelects();
    document.getElementById('subEditId').value = editId ? String(editId) : '';
    const titleEl = document.getElementById('subjectModalTitle');
    if (editId) {
        const s = state.subjects.find(x => String(x.id) === String(editId));
        if (s) {
            document.getElementById('subModalName').value = s.subject_name || '';
            document.getElementById('subModalCode').value = s.subject_code || '';
            document.getElementById('subModalClassId').value = String(s.class_id || '');
            populateTeacherSelect('subModalTeacherId', s.teacher_id);
        }
        titleEl.textContent = 'Edit Subject';
    } else {
        if (state.selectedMasterClassId) {
            document.getElementById('subModalClassId').value = String(state.selectedMasterClassId);
        }
        populateTeacherSelect('subModalTeacherId', state.user?.id);
        titleEl.textContent = 'Add Subject';
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById('subjectModal')).show();
}

document.getElementById('subjectModalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('subModalErr');
    const btn = document.getElementById('subModalSaveBtn');
    errEl.classList.add('d-none');
    btn.disabled = true;
    const editId = document.getElementById('subEditId').value;
    const payload = {
        subject_name: document.getElementById('subModalName').value.trim(),
        subject_code: document.getElementById('subModalCode').value.trim() || null,
        class_id: parseInt(document.getElementById('subModalClassId').value, 10),
        teacher_id: parseIntOrNull(document.getElementById('subModalTeacherId').value),
    };
    try {
        await apiFetch(editId ? `/api/subjects/${editId}` : '/api/subjects', {
            method: editId ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        bootstrap.Modal.getInstance(document.getElementById('subjectModal')).hide();
        await loadLookups();
        renderAcademicsTables();
        showToast(editId ? 'Subject updated!' : 'Subject added!');
    } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false;
    }
});

async function deleteSubject(id) {
    const ok = await confirmDialog({
        title: 'Delete Subject?',
        message: 'This removes the subject from the selected class and timetable.',
        confirmLabel: 'Delete Subject',
    });
    if (!ok) return;
    try { await apiFetch(`/api/subjects/${id}`, { method: 'DELETE' }); await loadLookups(); renderAcademicsTables(); showToast('Subject deleted', 'info'); }
    catch (err) { showToast(err.message, 'error'); }
}

// ── Visual Weekly Timetable Grid (With Filter, 12h Times & Inline Actions) ──
function renderTimetableGrid(containerId, items, showClass = true, allowEdit = false) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()];
    el.innerHTML = days.map(day => {
        const slots = (items || []).filter(t => t.day_of_week === day).sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
        const isToday = day === todayName;
        return `
            <div class="tt-col ${isToday ? 'is-today' : ''}">
                <div class="tt-day-head">
                    <span>${day.slice(0, 3)}</span>
                    ${isToday ? '<span class="badge bg-primary" style="font-size:10px;">TODAY</span>' : `<span class="text-muted" style="font-size:11px;">${slots.length}</span>`}
                </div>
                ${slots.length ? slots.map(t => `
                    <div class="tt-slot">
                        <div class="tt-slot-head">
                            <div class="tt-slot-time">${escapeHtml(formatTime12h(t.start_time))}–${escapeHtml(formatTime12h(t.end_time))}</div>
                            ${allowEdit ? renderRowActionsMenu([
                                { label: 'Edit Slot', icon: 'fa-pen', onclick: `openTimetableModal(${t.id})` },
                                'divider',
                                { label: 'Remove Slot', icon: 'fa-trash', danger: true, onclick: `deleteTimetable(${t.id})` },
                            ]) : ''}
                        </div>
                        <div class="tt-slot-subject">${escapeHtml(t.subject_name)}</div>
                        <div class="tt-slot-meta">
                            ${showClass && t.class_name ? `${escapeHtml(t.class_name)} ${escapeHtml(t.section || '')} · ` : ''}
                            Room ${escapeHtml(t.room || '-')}
                        </div>
                    </div>
                `).join('') : '<div class="text-muted small opacity-50 pt-2">No lectures</div>'}
            </div>`;
    }).join('');
}

function toggleTimetableMode(scope, mode) {
    const isGrid = mode === 'grid';
    if (scope === 'teacher') {
        document.getElementById('timetableGridWrap').classList.toggle('d-none', !isGrid);
        document.getElementById('timetableTableWrap').classList.toggle('d-none', isGrid);
        document.getElementById('ttViewGridBtn').classList.toggle('active', isGrid);
        document.getElementById('ttViewTableBtn').classList.toggle('active', !isGrid);
    } else {
        document.getElementById('stTimetableGridWrap').classList.toggle('d-none', !isGrid);
        document.getElementById('stTimetableTableWrap').classList.toggle('d-none', isGrid);
        document.getElementById('stTtViewGridBtn').classList.toggle('active', isGrid);
        document.getElementById('stTtViewTableBtn').classList.toggle('active', !isGrid);
    }
}

async function loadTimetable() {
    try {
        const filterCid = document.getElementById('ttFilterClassId')?.value || '';
        const url = filterCid ? `/api/timetable?class_id=${encodeURIComponent(filterCid)}` : '/api/timetable';
        const res = await apiFetch(url);
        state.timetableItems = res.items || [];
        const metaEl = document.getElementById('ttSlotCountMeta');
        if (metaEl) metaEl.textContent = `${state.timetableItems.length} slot${state.timetableItems.length === 1 ? '' : 's'}`;
        renderTimetableGrid('timetableGrid', state.timetableItems, !filterCid, true);
        const classMap = new Map(state.classes.map(c => [String(c.id), c]));
        document.getElementById('timetableBody').innerHTML = state.timetableItems.map(t => {
            const clsObj = classMap.get(String(t.class_id));
            const semTxt = clsObj?.semester ? ` · Sem ${clsObj.semester}` : '';
            const actions = renderRowActionsMenu([
                { label: 'Edit Slot', icon: 'fa-pen', onclick: `openTimetableModal(${t.id})` },
                'divider',
                { label: 'Remove Slot', icon: 'fa-trash', danger: true, onclick: `deleteTimetable(${t.id})` },
            ]);
            return `<tr><td class="fw-semibold">${escapeHtml(t.day_of_week)}</td><td><span class="code-pill">${escapeHtml(formatTime12h(t.start_time))} – ${escapeHtml(formatTime12h(t.end_time))}</span></td>
            <td>${escapeHtml(t.class_name)} ${escapeHtml(t.section || '')}<span class="text-muted small">${escapeHtml(semTxt)}</span></td><td>${escapeHtml(t.subject_name)}</td>
            <td>${escapeHtml(t.teacher_name)}</td><td>${escapeHtml(t.room || '-')}</td>
            <td class="text-end">${actions}</td></tr>`;
        }).join('') || '<tr><td colspan="7">' + renderEmptyState('fa-calendar-days', 'No timetable slots yet', 'Click "Add Slot" to schedule a lecture.') + '</td></tr>';
    } catch (err) { showToast(err.message, 'error'); }
}

function openTimetableModal(editId = null) {
    document.getElementById('ttModalErr').classList.add('d-none');
    document.getElementById('timetableModalForm').reset();
    document.getElementById('ttEditId').value = editId ? String(editId) : '';
    const titleEl = document.getElementById('timetableModalTitle');
    if (editId) {
        const t = state.timetableItems.find(x => String(x.id) === String(editId));
        if (t) {
            document.getElementById('ttClassId').value = String(t.class_id);
            populateSubjectSelects();
            document.getElementById('ttSubjectId').value = String(t.subject_id);
            document.getElementById('ttDay').value = t.day_of_week || 'Monday';
            document.getElementById('ttStart').value = String(t.start_time || '09:00').slice(0, 5);
            document.getElementById('ttEnd').value = String(t.end_time || '10:00').slice(0, 5);
            document.getElementById('ttRoom').value = t.room || '';
        }
        titleEl.textContent = 'Edit Timetable Slot';
    } else {
        const filterCid = document.getElementById('ttFilterClassId')?.value;
        if (filterCid) {
            document.getElementById('ttClassId').value = String(filterCid);
            populateSubjectSelects();
        }
        document.getElementById('ttStart').value = '09:00';
        document.getElementById('ttEnd').value = '10:00';
        titleEl.textContent = 'Add Timetable Slot';
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById('timetableModal')).show();
}

document.getElementById('timetableModalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('ttModalErr');
    const btn = document.getElementById('ttModalSaveBtn');
    errEl.classList.add('d-none');
    const st = document.getElementById('ttStart').value;
    const en = document.getElementById('ttEnd').value;
    if (en <= st) {
        errEl.textContent = 'End time must be after start time.';
        errEl.classList.remove('d-none');
        return;
    }
    btn.disabled = true;
    const editId = document.getElementById('ttEditId').value;
    const payload = {
        class_id: parseInt(document.getElementById('ttClassId').value, 10),
        subject_id: parseInt(document.getElementById('ttSubjectId').value, 10),
        day_of_week: document.getElementById('ttDay').value,
        start_time: st + ':00',
        end_time: en + ':00',
        room: document.getElementById('ttRoom').value.trim() || null,
    };
    try {
        await apiFetch(editId ? `/api/timetable/${editId}` : '/api/timetable', {
            method: editId ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        bootstrap.Modal.getInstance(document.getElementById('timetableModal')).hide();
        await loadTimetable();
        showToast(editId ? 'Timetable slot updated!' : 'Timetable slot added!');
    } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false;
    }
});

async function deleteTimetable(id) {
    const ok = await confirmDialog({
        title: 'Remove Timetable Slot?',
        message: 'This removes the lecture slot from both Faculty and Student weekly timetables.',
        confirmLabel: 'Remove Slot',
    });
    if (!ok) return;
    try { await apiFetch(`/api/timetable/${id}`, { method: 'DELETE' }); await loadTimetable(); showToast('Slot removed', 'info'); }
    catch (err) { showToast(err.message, 'error'); }
}

// ── Reports, Detention & Leaves ─────────────────────────────────────────────
function getFilteredReportRows() {
    const q = (document.getElementById('reportSearchInput')?.value || '').trim().toLowerCase();
    const stFilter = (document.getElementById('reportStatusFilter')?.value || '').trim().toLowerCase();
    return (state.reportRows || []).filter(r => {
        if (stFilter && String(r.status || '').toLowerCase() !== stFilter) return false;
        if (!q) return true;
        return String(r.student_name || '').toLowerCase().includes(q)
            || String(r.enrollment || '').toLowerCase().includes(q)
            || String(r.subject_name || '').toLowerCase().includes(q);
    });
}

async function loadAttendanceReport() {
    const classId = document.getElementById('reportClassId').value;
    const dateFrom = document.getElementById('reportDateFrom').value;
    const dateTo = document.getElementById('reportDateTo').value;
    const filterOpts = {};
    const p = new URLSearchParams();
    if (classId) { p.set('class_id', classId); filterOpts.class_id = classId; }
    if (dateFrom) { p.set('date_from', dateFrom); filterOpts.date_from = dateFrom; }
    if (dateTo) { p.set('date_to', dateTo); filterOpts.date_to = dateTo; }
    loadAnalyticsCharts(filterOpts);
    try {
        const res = await apiFetch(`/api/attendance/report?${p.toString()}`);
        state.reportRows = res.records || [];
        state.reportPage = 1;
        renderReportRows();
    } catch (err) { showToast(err.message, 'error'); }
}

function renderReportRows() {
    const rows = getFilteredReportRows();

    const total = rows.length;
    const present = rows.filter(r => String(r.status).toLowerCase() === 'present').length;
    const ai = rows.filter(r => String(r.method || '').toLowerCase().includes('face') || String(r.method || '').toLowerCase().includes('ai')).length;
    const manual = total - ai;

    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('repStatTotal', total);
    setT('repStatPresentPct', total ? `${Math.round((present / total) * 100)}%` : '0%');
    setT('repStatAiPct', total ? `${Math.round((ai / total) * 100)}%` : '0%');
    setT('repStatManual', manual);

    const pageSize = state.reportPageSize || 25;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (state.reportPage > totalPages) state.reportPage = totalPages;
    if (state.reportPage < 1) state.reportPage = 1;
    const start = (state.reportPage - 1) * pageSize;
    const pageRows = rows.slice(start, start + pageSize);

    document.getElementById('reportTableBody').innerHTML = pageRows.map(r => `
        <tr><td>${escapeHtml(r.attendance_date)}</td><td><span class="code-pill">${escapeHtml(r.enrollment)}</span></td><td class="fw-semibold">${escapeHtml(r.student_name)}</td>
        <td>${escapeHtml(r.class_name || '-')} ${escapeHtml(r.section || '')}</td><td>${escapeHtml(r.subject_name || '-')}</td>
        <td><span class="badge bg-light text-dark">${escapeHtml(r.method || '-')}</span></td><td>${statusBadge(r.status)}</td></tr>
    `).join('') || '<tr><td colspan="7">' + renderEmptyState('fa-table', 'No records found') + '</td></tr>';

    const pagEl = document.getElementById('reportPagination');
    if (pagEl) {
        const end = Math.min(total, start + pageSize);
        pagEl.innerHTML = total === 0 ? '' : `
            <div class="small text-muted">Showing <strong>${start + 1}–${end}</strong> of <strong>${total}</strong> records</div>
            <div class="btn-group btn-group-sm">
                <button type="button" class="btn btn-outline-secondary" ${state.reportPage <= 1 ? 'disabled' : ''} onclick="state.reportPage--; renderReportRows();"><i class="fas fa-chevron-left me-1"></i>Prev</button>
                <span class="btn btn-light disabled fw-semibold">Page ${state.reportPage} / ${totalPages}</span>
                <button type="button" class="btn btn-outline-secondary" ${state.reportPage >= totalPages ? 'disabled' : ''} onclick="state.reportPage++; renderReportRows();">Next<i class="fas fa-chevron-right ms-1"></i></button>
            </div>`;
    }
}

function getFilteredDetentionRows() {
    const q = (document.getElementById('detentionSearchInput')?.value || '').trim().toLowerCase();
    return (state.detentionCache || []).filter(r =>
        !q || `${r.name || ''} ${r.enrollment || ''} ${r.class_name || ''} ${r.section || ''}`.toLowerCase().includes(q)
    );
}

function calcClassesNeeded(present, total) {
    if (!total || (present / total) >= 0.75) return 0;
    return Math.max(1, Math.ceil((0.75 * total - present) / 0.25));
}

async function loadDetentionList() {
    try {
        const res = await apiFetch('/api/attendance/detention');
        state.detentionCache = res.items || [];
        renderDetentionRows();
    } catch (err) { showToast(err.message, 'error'); }
}

function renderDetentionRows() {
    const list = getFilteredDetentionRows();
    document.getElementById('detentionTableBody').innerHTML = list.map(r => {
        const sid = r.student_id || r.id;
        const needed = calcClassesNeeded(Number(r.present_count || 0), Number(r.total_count || 0));
        return `
        <tr>
            <td><span class="code-pill">${escapeHtml(r.enrollment)}</span></td>
            <td class="fw-semibold">${escapeHtml(r.name)}</td>
            <td>${escapeHtml(r.class_name)} ${escapeHtml(r.section || '')}</td>
            <td>${r.present_count} / ${r.total_count}</td>
            <td style="min-width:130px;">
                <div class="d-flex align-items-center gap-2">
                    <div class="progress-slim flex-grow-1"><div class="h-100 bg-danger" style="width:${Math.min(100, r.attendance_pct)}%"></div></div>
                    <span class="badge badge-contrast-danger">${r.attendance_pct}%</span>
                </div>
            </td>
            <td><span class="badge badge-contrast-warning">+${needed} class${needed === 1 ? '' : 'es'}</span></td>
            <td class="text-end text-nowrap no-print">
                <button type="button" class="btn btn-sm btn-outline-warning text-dark me-1" onclick="sendDetentionWarning(${sid}, '${escapeHtml(r.name).replace(/'/g, '')}', ${r.attendance_pct})" title="Send 75% warning alert" aria-label="Warn ${escapeHtml(r.name)}"><i class="fas fa-bell me-1"></i>Warn</button>
                <button type="button" class="btn btn-sm btn-outline-primary" onclick="openStudentQuickView(${sid})" title="Quick view student" aria-label="View ${escapeHtml(r.name)}"><i class="fas fa-eye"></i></button>
            </td>
        </tr>`;
    }).join('') || '<tr><td colspan="7">' + renderEmptyState('fa-circle-check', 'All students above 75%', state.detentionCache.length ? 'No students match your search filter.' : 'No students are currently on the detention list.') + '</td></tr>';
}

async function sendDetentionWarning(studentId, studentName, pct) {
    const ok = await confirmDialog({
        title: 'Send Attendance Warning?',
        message: `Send an attendance shortage alert (${pct}%) to ${studentName} and linked parent(s)?`,
        confirmLabel: 'Send Warning',
        variant: 'warning',
    });
    if (!ok) return;
    try {
        await apiFetch('/api/notifications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                student_id: studentId,
                category: 'detention',
                title: 'Attendance Shortage Warning (<75%)',
                message: `Your current attendance is ${pct}%, below the mandatory 75% threshold. Please attend upcoming lectures regularly.`,
            }),
        });
        showToast(`Warning sent to ${studentName}`);
    } catch (err) { showToast(err.message, 'error'); }
}

function safeCsvCell(v) {
    const s = String(v ?? '');
    const guarded = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
    return `"${guarded.replace(/"/g, '""')}"`;
}

function exportReportCSV() {
    const rows = getFilteredReportRows();
    if (!rows.length) return showToast('No matching records to export.', 'error');
    const lines = ['Date,Enrollment,Student,Class,Section,Subject,Method,Status'];
    for (const r of rows) lines.push([safeCsvCell(r.attendance_date), safeCsvCell(r.enrollment), safeCsvCell(r.student_name), safeCsvCell(r.class_name), safeCsvCell(r.section), safeCsvCell(r.subject_name), safeCsvCell(r.method), safeCsvCell(r.status)].join(','));
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a'); a.href = url;
    a.download = `rolllens_attendance_${getLocalISODate()}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${rows.length} filtered record(s)!`);
}

function exportDetentionCSV() {
    const rows = getFilteredDetentionRows();
    if (!rows.length) return showToast('No detention records to export.', 'error');
    const lines = ['Enrollment,Student,Class,Section,Present,Total,Attendance%,ClassesNeeded'];
    for (const r of rows) {
        const needed = calcClassesNeeded(Number(r.present_count || 0), Number(r.total_count || 0));
        lines.push([safeCsvCell(r.enrollment), safeCsvCell(r.name), safeCsvCell(r.class_name), safeCsvCell(r.section), safeCsvCell(r.present_count), safeCsvCell(r.total_count), safeCsvCell(r.attendance_pct), safeCsvCell(needed)].join(','));
    }
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a'); a.href = url;
    a.download = `rolllens_detention_${getLocalISODate()}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${rows.length} detention record(s)!`);
}

function setLeaveFilter(mode, btnEl) {
    state.leaveFilter = mode || 'Pending';
    document.querySelectorAll('[data-leave-filter]').forEach(b => b.classList.toggle('active', b === btnEl || b.dataset.leaveFilter === state.leaveFilter));
    renderTeacherLeaves();
}

async function loadTeacherLeaves() {
    try {
        const res = await apiFetch('/api/teacher/leaves');
        state.leavesCache = res.items || [];
        const pendingCount = state.leavesCache.filter(l => l.status === 'Pending').length;
        ['repLeavesTabBadge', 'pendingLeavesBadge', 'adminPendingLeavesBadge'].forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            el.textContent = pendingCount;
            el.classList.toggle('d-none', pendingCount === 0);
        });
        renderTeacherLeaves();
    } catch (err) { showToast(err.message, 'error'); }
}

function renderTeacherLeaves() {
    const mode = state.leaveFilter || 'Pending';
    const list = (state.leavesCache || []).filter(l => mode === 'All' || l.status === mode);
    document.getElementById('teacherLeavesBody').innerHTML = list.map(l => `
        <tr>
            <td><div class="fw-semibold">${escapeHtml(l.student_name)}</div><small class="text-muted">${escapeHtml(l.enrollment)}</small></td>
            <td>${escapeHtml(l.class_name || '-')} ${escapeHtml(l.section || '')}</td>
            <td class="small text-nowrap">${escapeHtml(l.from_date)} → ${escapeHtml(l.to_date)}</td>
            <td class="small">${escapeHtml(l.reason)}</td>
            <td>${statusBadge(l.status)}</td>
            <td class="small text-muted">${escapeHtml(l.admin_remarks || '-')}</td>
            <td class="text-end text-nowrap">${l.status === 'Pending'
                ? `<button type="button" class="btn btn-sm btn-success me-1" onclick="openReviewLeaveModal(${l.id},'Approved','${escapeHtml(l.student_name).replace(/'/g, '')}')">Approve</button><button type="button" class="btn btn-sm btn-outline-danger" onclick="openReviewLeaveModal(${l.id},'Rejected','${escapeHtml(l.student_name).replace(/'/g, '')}')">Reject</button>`
                : '<span class="small text-muted">Reviewed</span>'}</td>
        </tr>
    `).join('') || '<tr><td colspan="7">' + renderEmptyState('fa-envelope-open-text', `No ${mode === 'All' ? '' : mode.toLowerCase() + ' '}leave applications`) + '</td></tr>';
}

function openReviewLeaveModal(id, status, studentName) {
    document.getElementById('revLeaveId').value = String(id);
    document.getElementById('revLeaveStatus').value = status;
    document.getElementById('revLeaveRemarks').value = '';
    document.getElementById('reviewLeaveModalTitle').textContent = `${status === 'Approved' ? 'Approve' : 'Reject'} Leave`;
    document.getElementById('revLeaveSummary').textContent = `${status === 'Approved' ? 'Approve' : 'Reject'} leave application for ${studentName}.`;
    const btn = document.getElementById('revLeaveSaveBtn');
    btn.className = `btn btn-sm ${status === 'Approved' ? 'btn-success' : 'btn-danger'} rounded-pill px-3 fw-semibold`;
    btn.textContent = status === 'Approved' ? 'Approve Leave' : 'Reject Leave';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('reviewLeaveModal')).show();
}

document.getElementById('reviewLeaveForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('revLeaveId').value;
    const status = document.getElementById('revLeaveStatus').value;
    const remarks = document.getElementById('revLeaveRemarks').value.trim();
    const btn = document.getElementById('revLeaveSaveBtn');
    btn.disabled = true;
    try {
        await apiFetch(`/api/teacher/leaves/${id}/status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status, admin_remarks: remarks || null }),
        });
        bootstrap.Modal.getInstance(document.getElementById('reviewLeaveModal'))?.hide();
        await loadTeacherLeaves();
        showToast(`Leave ${status.toLowerCase()}!`);
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
    }
});

// ── PHASE 4: COMMS (SEARCHABLE REMARKS, SENT NOTICES) & ADMIN MANAGE ────────
function populateRemarkStudents() {
    const cid = document.getElementById('remarkClassFilter')?.value || '';
    const q = (document.getElementById('remarkStudentSearch')?.value || '').trim().toLowerCase();
    const list = (state.allStudentsCache || [])
        .filter(s => !cid || String(s.class_id) === String(cid))
        .filter(s => !q || `${s.name} ${s.enrollment}`.toLowerCase().includes(q))
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    const sel = document.getElementById('remarkStudentId');
    if (!sel) return;
    sel.innerHTML = list.map(s => `<option value="${s.id}">${escapeHtml(s.name)} (${escapeHtml(s.enrollment)})</option>`).join('')
        || '<option value="">No matching students</option>';
}

function toggleNotifScope() {
    const all = document.getElementById('notifAllClassesToggle')?.checked;
    const grp = document.getElementById('notifClassGroup');
    const sel = document.getElementById('notifClassId');
    if (grp) grp.classList.toggle('d-none', Boolean(all));
    if (sel) sel.required = !all;
}

function switchCommsFeed(mode) {
    state.commsFeedMode = mode;
    const isRem = mode === 'remarks';
    document.getElementById('remarksListContainer').classList.toggle('d-none', !isRem);
    document.getElementById('sentNoticesContainer').classList.toggle('d-none', isRem);
    document.getElementById('feedRemarksBtn').classList.toggle('active', isRem);
    document.getElementById('feedSentBtn').classList.toggle('active', !isRem);
    const cnt = isRem ? (state.remarksCache || []).length : (state.sentNoticesCache || []).length;
    document.getElementById('commsFeedCount').textContent = `${cnt} item${cnt === 1 ? '' : 's'}`;
}

async function loadCommsView() {
    try {
        const allWrap = document.getElementById('notifAllClassesWrap');
        if (allWrap) allWrap.classList.toggle('d-none', state.user?.role !== 'admin');
        const [stRes, remRes, sentRes] = await Promise.all([
            apiFetch('/api/students'),
            apiFetch('/api/remarks'),
            apiFetch('/api/notifications/sent').catch(() => ({ items: [] })),
        ]);
        state.allStudentsCache = stRes.students || [];
        state.remarksCache = remRes.items || [];
        state.sentNoticesCache = sentRes.items || [];
        populateRemarkStudents();

        document.getElementById('remarksListContainer').innerHTML = state.remarksCache.map(r => {
            const actions = renderRowActionsMenu([
                { label: 'Edit Remark', icon: 'fa-pen', onclick: `openRemarkEditModal(${r.id})` },
                'divider',
                { label: 'Delete Remark', icon: 'fa-trash', danger: true, onclick: `deleteRemark(${r.id})` },
            ]);
            return `<div class="p-3 rounded-3 bg-light mb-2 border">
                <div class="d-flex justify-content-between align-items-start gap-2">
                    <div class="min-width-0">
                        <strong class="small">${escapeHtml(r.student_name)}</strong>
                        <span class="code-pill ms-1">${escapeHtml(r.enrollment)}</span>
                    </div>
                    <div class="d-flex align-items-center gap-1 flex-shrink-0">
                        <span class="badge badge-contrast-primary text-capitalize">${escapeHtml(r.remark_type)}</span>
                        ${actions}
                    </div>
                </div>
                <div class="small mt-1">${escapeHtml(r.remark_text)}</div>
                <div class="text-muted mt-1" style="font-size:12px;">By ${escapeHtml(r.teacher_name)} · ${escapeHtml(r.created_at)}</div>
            </div>`;
        }).join('') || renderEmptyState('fa-comment-dots', 'No remarks posted yet', 'Use the form on the left to add student remarks.');

        document.getElementById('sentNoticesContainer').innerHTML = state.sentNoticesCache.map(n => `
            <div class="p-3 rounded-3 bg-light mb-2 border">
                <div class="d-flex justify-content-between align-items-start gap-2">
                    <strong class="small">${escapeHtml(n.title)}</strong>
                    <span class="badge badge-contrast-info">${n.recipient_count} recipient${n.recipient_count === 1 ? '' : 's'}</span>
                </div>
                <div class="small text-secondary mt-1">${escapeHtml(n.message)}</div>
                <div class="text-muted mt-1" style="font-size:12px;">${escapeHtml(n.created_at)}</div>
            </div>
        `).join('') || renderEmptyState('fa-bell', 'No notices sent yet', 'Broadcast announcements will appear here.');

        switchCommsFeed(state.commsFeedMode || 'remarks');
    } catch (err) { showToast(err.message, 'error'); }
}

document.getElementById('addRemarkForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const sid = parseIntOrNull(document.getElementById('remarkStudentId').value);
    if (!sid) return showToast('Select a valid student first.', 'error');
    try {
        await apiFetch('/api/remarks', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ student_id: sid, remark_type: document.getElementById('remarkType').value, remark_text: document.getElementById('remarkText').value.trim() }),
        });
        document.getElementById('remarkText').value = '';
        await loadCommsView();
        showToast('Remark posted!');
    } catch (err) { showToast(err.message, 'error'); }
});

function openRemarkEditModal(id) {
    const r = (state.remarksCache || []).find(x => String(x.id) === String(id));
    if (!r) return;
    document.getElementById('remEditId').value = String(r.id);
    document.getElementById('remEditType').value = r.remark_type || 'general';
    document.getElementById('remEditText').value = r.remark_text || '';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('remarkEditModal')).show();
}

document.getElementById('remarkEditForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('remEditId').value;
    try {
        await apiFetch(`/api/remarks/${id}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ remark_type: document.getElementById('remEditType').value, remark_text: document.getElementById('remEditText').value.trim() }),
        });
        bootstrap.Modal.getInstance(document.getElementById('remarkEditModal')).hide();
        await loadCommsView();
        showToast('Remark updated!');
    } catch (err) { showToast(err.message, 'error'); }
});

async function deleteRemark(id) {
    const ok = await confirmDialog({ title: 'Delete Remark?', message: 'This removes the remark from Student & Parent portals.', confirmLabel: 'Delete Remark' });
    if (!ok) return;
    try { await apiFetch(`/api/remarks/${id}`, { method: 'DELETE' }); await loadCommsView(); showToast('Remark deleted', 'info'); }
    catch (err) { showToast(err.message, 'error'); }
}

document.getElementById('sendNotifForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const allClasses = Boolean(document.getElementById('notifAllClassesToggle')?.checked);
    const payload = {
        title: document.getElementById('notifTitle').value.trim(),
        message: document.getElementById('notifMessage').value.trim(),
        all_classes: allClasses,
        class_id: allClasses ? null : parseIntOrNull(document.getElementById('notifClassId').value),
    };
    try {
        const res = await apiFetch('/api/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        document.getElementById('sendNotifForm').reset();
        toggleNotifScope();
        state.commsFeedMode = 'sent';
        await loadCommsView();
        showToast(res.message);
    } catch (err) { showToast(err.message, 'error'); }
});

// ── Admin Inner Segmented Tabs & Full CRUD Modals ───────────────────────────
function switchAdminInnerTab(tabKey, btnEl) {
    document.querySelectorAll('.inner-seg-btn').forEach(b => b.classList.toggle('active', b === btnEl || b.dataset.admTab === tabKey));
    document.getElementById('admInnerFaculty').classList.toggle('d-none', tabKey !== 'faculty');
    document.getElementById('admInnerDepartments').classList.toggle('d-none', tabKey !== 'departments');
    document.getElementById('admInnerParents').classList.toggle('d-none', tabKey !== 'parents');
}

async function loadAdminManage() {
    try {
        const [uRes, dRes, pRes, sRes] = await Promise.all([
            apiFetch('/api/users'), apiFetch('/api/departments'),
            apiFetch('/api/admin/parents'), apiFetch('/api/students'),
        ]);
        state.usersCache = uRes.items || [];
        state.deptsCache = dRes.items || [];
        state.parentsCache = pRes.items || [];
        state.allStudentsCache = sRes.students || [];

        const setC = (id, n) => { const el = document.getElementById(id); if (el) el.textContent = n; };
        setC('admTabCountUsers', state.usersCache.length);
        setC('admTabCountDepts', state.deptsCache.length);
        setC('admTabCountParents', state.parentsCache.length);

        document.getElementById('adminUsersBody').innerHTML = state.usersCache.map(u => {
            const actions = renderRowActionsMenu([
                { label: 'Edit Account', icon: 'fa-pen', onclick: `openUserModal(${u.id})` },
                'divider',
                { label: 'Delete Account', icon: 'fa-trash', danger: true, onclick: `deleteUser(${u.id})` },
            ]);
            const stBadge = u.status === 'Inactive'
                ? '<span class="badge badge-contrast-warning">Inactive</span>'
                : '<span class="badge badge-contrast-success">Active</span>';
            return `<tr>
                <td class="fw-semibold">${escapeHtml(u.name)}</td>
                <td class="small">${escapeHtml(u.email)}</td>
                <td><span class="badge badge-contrast-info text-capitalize">${escapeHtml(u.role)}</span></td>
                <td class="small text-muted">${escapeHtml(u.department || '-')}${u.phone ? ` · ${escapeHtml(u.phone)}` : ''}</td>
                <td>${stBadge}</td>
                <td class="text-end">${actions}</td>
            </tr>`;
        }).join('') || '<tr><td colspan="6">' + renderEmptyState('fa-users', 'No staff accounts found') + '</td></tr>';

        document.getElementById('adminDeptsBody').innerHTML = state.deptsCache.map(d => {
            const actions = renderRowActionsMenu([
                { label: 'Delete Department', icon: 'fa-trash', danger: true, onclick: `deleteDept(${d.id})` },
            ]);
            return `<tr><td class="fw-semibold">${escapeHtml(d.name)}</td><td><span class="code-pill">${escapeHtml(d.code || '-')}</span></td>
            <td class="text-end">${actions}</td></tr>`;
        }).join('') || '<tr><td colspan="3">' + renderEmptyState('fa-building-columns', 'No departments added yet') + '</td></tr>';

        document.getElementById('adminParentsBody').innerHTML = state.parentsCache.map(p => {
            const chips = (p.children || []).map(c =>
                `<span class="child-link-chip">${escapeHtml(c.student_name)} <span class="opacity-75">(${escapeHtml(c.relation)})</span><button type="button" class="child-chip-unlink" title="Unlink ${escapeHtml(c.student_name)}" aria-label="Unlink ${escapeHtml(c.student_name)}" onclick="unlinkParentChild(${p.id}, ${c.student_id}, '${escapeHtml(c.student_name).replace(/'/g, '')}')"><i class="fas fa-xmark"></i></button></span>`
            ).join('') || '<span class="text-muted small">No linked children</span>';
            const actions = renderRowActionsMenu([
                { label: 'Link Child', icon: 'fa-link', iconCls: 'text-success', onclick: `openLinkParentModal(${p.id})` },
                'divider',
                { label: 'Delete Parent', icon: 'fa-trash', danger: true, onclick: `deleteParent(${p.id})` },
            ]);
            return `<tr>
                <td><div class="fw-semibold small">${escapeHtml(p.name)}</div><div class="text-muted" style="font-size:12px;">${escapeHtml(p.email || '-')}${p.phone ? ` · ${escapeHtml(p.phone)}` : ''}</div></td>
                <td>${chips}</td>
                <td class="text-end">${actions}</td>
            </tr>`;
        }).join('') || '<tr><td colspan="3">' + renderEmptyState('fa-people-roof', 'No parent accounts yet', 'Click "Add Parent" to create a guardian login.') + '</td></tr>';
    } catch (err) { showToast(err.message, 'error'); }
}

function openUserModal(editId = null) {
    document.getElementById('usrModalErr').classList.add('d-none');
    document.getElementById('userModalForm').reset();
    document.getElementById('usrEditId').value = editId ? String(editId) : '';
    const emailEl = document.getElementById('usrModalEmail');
    const pwEl = document.getElementById('usrModalPass');
    const pwLbl = document.getElementById('usrModalPassLabel');
    const statusWrap = document.getElementById('usrStatusWrap');
    if (editId) {
        const u = (state.usersCache || []).find(x => String(x.id) === String(editId));
        if (u) {
            document.getElementById('usrModalName').value = u.name || '';
            emailEl.value = u.email || '';
            emailEl.disabled = true;
            document.getElementById('usrModalRole').value = u.role || 'teacher';
            document.getElementById('usrModalStatus').value = u.status || 'Active';
            document.getElementById('usrModalDept').value = u.department || '';
            document.getElementById('usrModalPhone').value = u.phone || '';
        }
        pwEl.required = false;
        pwEl.placeholder = 'Leave blank to keep existing password';
        pwLbl.textContent = 'Reset Password (optional)';
        statusWrap.classList.remove('d-none');
        document.getElementById('userModalTitle').textContent = 'Edit Faculty / Admin';
    } else {
        emailEl.disabled = false;
        pwEl.required = true;
        pwEl.placeholder = 'Min 6 characters';
        pwLbl.textContent = 'Password *';
        statusWrap.classList.add('d-none');
        document.getElementById('userModalTitle').textContent = 'Add Faculty / Admin';
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById('userModal')).show();
}

document.getElementById('userModalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('usrModalErr');
    const btn = document.getElementById('usrModalSaveBtn');
    errEl.classList.add('d-none');
    btn.disabled = true;
    const editId = document.getElementById('usrEditId').value;
    const pw = document.getElementById('usrModalPass').value.trim();
    try {
        if (editId) {
            await apiFetch(`/api/users/${editId}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: document.getElementById('usrModalName').value.trim(),
                    role: document.getElementById('usrModalRole').value,
                    status: document.getElementById('usrModalStatus').value,
                    department: document.getElementById('usrModalDept').value.trim() || null,
                    phone: document.getElementById('usrModalPhone').value.trim() || null,
                    password: pw || null,
                }),
            });
            showToast('Account updated!');
        } else {
            await apiFetch('/api/auth/register', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: document.getElementById('usrModalName').value.trim(),
                    email: document.getElementById('usrModalEmail').value.trim(),
                    password: pw,
                    role: document.getElementById('usrModalRole').value,
                    department: document.getElementById('usrModalDept').value.trim() || null,
                    phone: document.getElementById('usrModalPhone').value.trim() || null,
                }),
            });
            showToast('Account created!');
        }
        bootstrap.Modal.getInstance(document.getElementById('userModal')).hide();
        await loadAdminManage();
    } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false;
    }
});

async function deleteUser(id) {
    const ok = await confirmDialog({
        title: 'Delete User Account?',
        message: 'This permanently removes access for this faculty or admin account.',
        confirmLabel: 'Delete Account',
    });
    if (!ok) return;
    try { await apiFetch(`/api/users/${id}`, { method: 'DELETE' }); await loadAdminManage(); showToast('User deleted', 'info'); }
    catch (err) { showToast(err.message, 'error'); }
}

function openDeptModal() {
    document.getElementById('deptModalErr').classList.add('d-none');
    document.getElementById('deptModalForm').reset();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('deptModal')).show();
}

document.getElementById('deptModalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('deptModalErr');
    errEl.classList.add('d-none');
    try {
        await apiFetch('/api/departments', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: document.getElementById('deptModalName').value.trim(), code: document.getElementById('deptModalCode').value.trim() || null }),
        });
        bootstrap.Modal.getInstance(document.getElementById('deptModal')).hide();
        await loadAdminManage();
        showToast('Department added!');
    } catch (err) { errEl.textContent = err.message; errEl.classList.remove('d-none'); }
});

async function deleteDept(id) {
    const ok = await confirmDialog({
        title: 'Delete Department?',
        message: 'Are you sure you want to delete this department? Classes or faculty linked to it may lose their tag.',
        confirmLabel: 'Delete Department',
    });
    if (!ok) return;
    try { await apiFetch(`/api/departments/${id}`, { method: 'DELETE' }); await loadAdminManage(); showToast('Department deleted', 'info'); }
    catch (err) { showToast(err.message, 'error'); }
}

function openParentModal() {
    document.getElementById('parModalErr').classList.add('d-none');
    document.getElementById('parentModalForm').reset();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('parentModal')).show();
}

document.getElementById('parentModalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('parModalErr');
    errEl.classList.add('d-none');
    const pw = document.getElementById('parModalPass').value.trim();
    try {
        await apiFetch('/api/admin/parents', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: document.getElementById('parModalName').value.trim(),
                email: document.getElementById('parModalEmail').value.trim(),
                phone: document.getElementById('parModalPhone').value.trim() || null,
                password: pw || 'parent123',
            }),
        });
        bootstrap.Modal.getInstance(document.getElementById('parentModal')).hide();
        await loadAdminManage();
        showToast(`Parent created! Initial password: ${pw || 'parent123'}`);
    } catch (err) { errEl.textContent = err.message; errEl.classList.remove('d-none'); }
});

function populateLinkStudentOptions() {
    const q = (document.getElementById('linkStudentSearch')?.value || '').trim().toLowerCase();
    const list = (state.allStudentsCache || [])
        .filter(s => !q || `${s.name} ${s.enrollment}`.toLowerCase().includes(q))
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    const sel = document.getElementById('linkStudentId');
    if (sel) sel.innerHTML = list.map(s => `<option value="${s.id}">${escapeHtml(s.name)} (${escapeHtml(s.enrollment)})</option>`).join('') || '<option value="">No matching students</option>';
}

function openLinkParentModal(parentId = null) {
    const pSel = document.getElementById('linkParentId');
    pSel.innerHTML = (state.parentsCache || []).map(p => `<option value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.email || '-')})</option>`).join('') || '<option value="">No parents</option>';
    if (parentId) pSel.value = String(parentId);
    const sInp = document.getElementById('linkStudentSearch');
    if (sInp) sInp.value = '';
    populateLinkStudentOptions();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('linkParentModal')).show();
}

document.getElementById('linkParentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pid = parseIntOrNull(document.getElementById('linkParentId').value);
    const sid = parseIntOrNull(document.getElementById('linkStudentId').value);
    if (!pid || !sid) return showToast('Select both a parent and a student.', 'error');
    try {
        await apiFetch('/api/admin/parents/link', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ parent_id: pid, student_id: sid, relation: document.getElementById('linkRelation').value }),
        });
        bootstrap.Modal.getInstance(document.getElementById('linkParentModal')).hide();
        await loadAdminManage();
        showToast('Parent linked to student!');
    } catch (err) { showToast(err.message, 'error'); }
});

async function unlinkParentChild(parentId, studentId, studentName) {
    const ok = await confirmDialog({
        title: 'Unlink Student?',
        message: `Remove ${studentName} from this parent's linked children list?`,
        confirmLabel: 'Unlink',
    });
    if (!ok) return;
    try {
        await apiFetch(`/api/admin/parents/${parentId}/students/${studentId}`, { method: 'DELETE' });
        await loadAdminManage();
        showToast('Student unlinked', 'info');
    } catch (err) { showToast(err.message, 'error'); }
}

async function deleteParent(id) {
    const ok = await confirmDialog({
        title: 'Delete Parent Account?',
        message: 'This permanently deletes the parent login and unlinks all associated children.',
        confirmLabel: 'Delete Parent',
    });
    if (!ok) return;
    try { await apiFetch(`/api/admin/parents/${id}`, { method: 'DELETE' }); await loadAdminManage(); showToast('Parent deleted', 'info'); }
    catch (err) { showToast(err.message, 'error'); }
}

// ── Student & Parent Portals ────────────────────────────────────────────────
function updateStudentPredictor() {
    const slider = document.getElementById('stPredictorSlider');
    const lbl = document.getElementById('predDeltaLabel');
    const resEl = document.getElementById('stPredictorResult');
    const hintEl = document.getElementById('stPredictorHint');
    if (!slider || !resEl) return;

    const delta = parseInt(slider.value, 10) || 0;
    const basePres = state.studentStats.present_count || 0;
    const baseTot = state.studentStats.total_count || 0;
    const newTot = baseTot + Math.abs(delta);
    const newPres = delta >= 0 ? basePres + delta : basePres;
    const pct = newTot > 0 ? Math.round((newPres / newTot) * 1000) / 10 : 0;

    if (delta === 0) lbl.textContent = 'No change (0)';
    else if (delta > 0) lbl.textContent = `Attend next +${delta} class${delta === 1 ? '' : 'es'}`;
    else lbl.textContent = `Miss next ${Math.abs(delta)} class${Math.abs(delta) === 1 ? '' : 'es'}`;

    resEl.textContent = `Projected: ${pct}%`;
    if (newTot === 0) {
        resEl.className = 'predictor-result-pill bg-light text-muted border';
        hintEl.textContent = 'No lectures recorded yet';
    } else if (pct >= 75) {
        resEl.className = 'predictor-result-pill bg-success-subtle text-success border border-success-subtle';
        hintEl.textContent = `Safe standing (${newPres}/${newTot})`;
    } else {
        resEl.className = 'predictor-result-pill bg-danger-subtle text-danger border border-danger-subtle';
        hintEl.textContent = `Below 75% risk (${newPres}/${newTot})`;
    }
}

async function loadStudentPortal() {
    try {
        const data = await apiFetch('/api/student/portal');
        const st = data.student; const stats = data.stats;
        state.studentStats = stats;
        state.studentTimetableItems = data.timetable || [];

        document.getElementById('stWelcomeName').textContent = st.name || 'Student';
        document.getElementById('stAvatar').textContent = getInitials(st.name, 'S');
        document.getElementById('stWelcomeMeta').textContent = `${st.class_name || '-'} ${st.section || ''}`;
        document.getElementById('stWelcomeEnroll').textContent = `Enrollment: ${st.enrollment || '-'}`;
        const ring = document.getElementById('stRing');
        ring.style.setProperty('--pct', stats.attendance_pct); ring.classList.toggle('risk', stats.detention_risk);
        document.getElementById('stPct').textContent = `${stats.attendance_pct}%`;
        document.getElementById('stCount').textContent = `${stats.present_count} / ${stats.total_count}`;
        document.getElementById('stClass').textContent = `${st.class_name || '-'} ${st.section || ''}`;
        const faceLabel = humanFaceStatus(st.face_scan_status);
        document.getElementById('stFaceStatus').textContent = faceLabel;
        const faceSub = document.getElementById('stFaceSub');
        if (faceSub) faceSub.textContent = faceLabel === 'Face Ready' ? 'Enrolled for AI scan' : 'Contact faculty to enroll';
        document.getElementById('stLateAbsent').textContent = `${stats.late_count} / ${stats.absent_count}`;
        document.getElementById('studentDetentionBanner').classList.toggle('d-none', !stats.detention_risk);

        // 75% Goal Calculator
        const goalEl = document.getElementById('stGoalCalc');
        if (goalEl) {
            const tot = stats.total_count || 0;
            const pres = stats.present_count || 0;
            if (tot === 0) {
                goalEl.textContent = 'No lectures recorded yet';
                goalEl.className = 'small text-muted mt-1';
            } else if (stats.attendance_pct < 75) {
                const needed = Math.max(1, Math.ceil((0.75 * tot - pres) / 0.25));
                goalEl.textContent = `Attend next ${needed} lecture(s) to reach 75%`;
                goalEl.className = 'small fw-semibold mt-1 text-danger';
            } else {
                const margin = Math.max(0, Math.floor((pres - 0.75 * tot) / 0.75));
                goalEl.textContent = `Safe margin: ${margin} lecture(s) above 75%`;
                goalEl.className = 'small fw-semibold mt-1 text-success';
            }
        }
        updateStudentPredictor();

        // Today's Classes
        const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const todayName = weekdays[new Date().getDay()];
        const wdEl = document.getElementById('stTodayWeekday');
        if (wdEl) wdEl.textContent = todayName;
        const todayList = state.studentTimetableItems.filter(t => t.day_of_week === todayName);
        const todayContainer = document.getElementById('stTodayClassesList');
        if (todayContainer) {
            todayContainer.innerHTML = todayList.length
                ? todayList.map(t => `
                    <div class="col-md-4"><div class="p-3 rounded-3 bg-light border-start border-4 border-primary h-100">
                        <div class="fw-bold small">${escapeHtml(t.subject_name)}</div>
                        <div class="small text-muted mt-1"><i class="fas fa-clock me-1 text-primary"></i>${escapeHtml(formatTime12h(t.start_time))} – ${escapeHtml(formatTime12h(t.end_time))}</div>
                        <div class="small text-muted"><i class="fas fa-user-tie me-1"></i>${escapeHtml(t.teacher_name)} · Room ${escapeHtml(t.room || '-')}</div>
                    </div></div>
                `).join('')
                : `<div class="col-12 text-muted small">No classes scheduled for ${todayName}.</div>`;
        }

        document.getElementById('stSubjectsList').innerHTML = (data.subjects || []).map(s => `
            <div class="mb-3"><div class="d-flex justify-content-between small fw-semibold mb-1"><span>${escapeHtml(s.subject_name)}</span><span>${s.pct}% (${s.present_count}/${s.total_count})</span></div>
            <div class="progress-slim"><div class="h-100 ${s.pct >= 75 ? 'bg-success' : 'bg-danger'}" style="width:${s.pct}%"></div></div></div>
        `).join('') || '<div class="text-muted small">No subject attendance yet</div>';

        document.getElementById('stRemarksList').innerHTML = (data.remarks || []).map(r => `
            <div class="p-2 rounded-3 bg-light mb-2 border-start border-3 border-primary"><div class="small fw-semibold">${escapeHtml(r.remark_text)}</div>
            <div class="text-muted" style="font-size:11px;">${escapeHtml(r.teacher_name)} · ${escapeHtml(r.created_at)}</div></div>
        `).join('') || '<div class="text-muted small">No remarks</div>';

        state.studentNotificationsCache = data.notifications || [];
        state.studentHistoryCache = data.history || [];
        const stUnread = state.studentNotificationsCache.filter(n => !n.is_read).length;
        const stMarkBtn = document.getElementById('stMarkAllReadBtn');
        if (stMarkBtn) stMarkBtn.classList.toggle('d-none', stUnread === 0);

        document.getElementById('stNotificationsList').innerHTML = state.studentNotificationsCache.map(n => `
            <div class="p-2 rounded-3 ${n.is_read ? 'bg-light' : 'bg-warning-subtle'} mb-2 d-flex justify-content-between align-items-start gap-2">
                <div><div class="fw-semibold small">${escapeHtml(n.title)}</div><div class="text-muted" style="font-size:12px;">${escapeHtml(n.message)}</div></div>
                ${!n.is_read ? `<button type="button" class="btn btn-sm btn-link p-0 small flex-shrink-0" onclick="markRead(${n.id})">Read</button>` : ''}
            </div>
        `).join('') || '<div class="text-muted small">No notifications</div>';

        renderStudentHistory();

        renderTimetableGrid('stTimetableGrid', state.studentTimetableItems, false);
        document.getElementById('stTimetableBody').innerHTML = state.studentTimetableItems.map(t => `
            <tr><td class="fw-semibold">${escapeHtml(t.day_of_week)}</td><td><span class="code-pill">${escapeHtml(formatTime12h(t.start_time))} – ${escapeHtml(formatTime12h(t.end_time))}</span></td>
            <td>${escapeHtml(t.subject_name)}</td><td>${escapeHtml(t.teacher_name)}</td><td>${escapeHtml(t.room || '-')}</td></tr>
        `).join('') || '<tr><td colspan="5">' + renderEmptyState('fa-calendar-days', 'No timetable published yet') + '</td></tr>';

        document.getElementById('stLeavesBody').innerHTML = (data.leaves || []).map(l => `
            <tr><td class="small text-nowrap">${escapeHtml(l.from_date)} → ${escapeHtml(l.to_date)}</td><td class="small">${escapeHtml(l.reason)}</td>
            <td>${statusBadge(l.status)}</td><td class="small text-muted">${escapeHtml(l.admin_remarks || '-')}</td></tr>
        `).join('') || '<tr><td colspan="4" class="text-center text-muted py-3">No leave applications</td></tr>';
    } catch (err) { showToast(err.message, 'error'); }
}

function setStudentHistoryFilter(mode, btnEl) {
    state.studentHistoryFilter = mode || 'All';
    document.querySelectorAll('[data-st-hist-filter]').forEach(b => b.classList.toggle('active', b === btnEl || b.dataset.stHistFilter === state.studentHistoryFilter));
    renderStudentHistory();
}

function renderStudentHistory() {
    const mode = state.studentHistoryFilter || 'All';
    const list = (state.studentHistoryCache || []).filter(h => mode === 'All' || String(h.status || '').toLowerCase() === mode.toLowerCase());
    document.getElementById('stHistoryBody').innerHTML = list.map(h => `
        <tr><td>${escapeHtml(h.attendance_date)}</td><td>${escapeHtml(h.subject_name)}</td><td>${escapeHtml(h.attendance_time ? formatTime12h(h.attendance_time) : '-')}</td>
        <td><span class="badge bg-light text-dark">${escapeHtml(h.method || '-')}</span></td><td>${statusBadge(h.status)}</td></tr>
    `).join('') || `<tr><td colspan="5" class="text-center text-muted py-3">No ${mode === 'All' ? '' : mode.toLowerCase() + ' '}attendance records yet</td></tr>`;
}

async function markRead(id) { await apiFetch(`/api/notifications/${id}/read`, { method: 'POST' }); await loadStudentPortal(); }

async function markAllStudentRead() {
    const unread = (state.studentNotificationsCache || []).filter(n => !n.is_read);
    if (!unread.length) return;
    try {
        await Promise.all(unread.map(n => apiFetch(`/api/notifications/${n.id}/read`, { method: 'POST' })));
        await loadStudentPortal();
        showToast('All notifications marked as read');
    } catch (err) { showToast(err.message, 'error'); }
}

document.getElementById('leaveFrom')?.addEventListener('change', (e) => {
    const toEl = document.getElementById('leaveTo');
    if (toEl && e.target.value) {
        toEl.min = e.target.value;
        if (toEl.value && toEl.value < e.target.value) toEl.value = e.target.value;
    }
});

document.getElementById('studentLeaveForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fromDate = document.getElementById('leaveFrom').value;
    const toDate = document.getElementById('leaveTo').value;
    if (toDate < fromDate) return showToast('End date cannot be before start date.', 'error');
    try {
        await apiFetch('/api/student/leaves', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from_date: fromDate, to_date: toDate, reason: document.getElementById('leaveReason').value.trim() }) });
        document.getElementById('studentLeaveForm').reset(); await loadStudentPortal(); showToast('Leave application submitted!');
    } catch (err) { showToast(err.message, 'error'); }
});

async function loadParentPortal() {
    try {
        const [data, leavesRes] = await Promise.all([
            apiFetch('/api/parent/portal'),
            apiFetch('/api/parent/leaves').catch(() => ({ items: [] })),
        ]);
        state.parentData = data;
        state.parentLeavesCache = leavesRes.items || [];
        renderParentLeavesTable();

        const notifs = data.notifications || [];
        const unreadList = notifs.filter(n => !n.is_read);
        const unread = unreadList.length;

        const badge = document.getElementById('parentUnreadBadge');
        if (badge) { badge.textContent = unread; badge.classList.toggle('d-none', unread === 0); }
        const markBtn = document.getElementById('parentMarkAllReadBtn');
        if (markBtn) markBtn.classList.toggle('d-none', unread === 0);
        const toggleBtn = document.getElementById('parentNotifToggleBtn');
        if (toggleBtn) toggleBtn.classList.toggle('d-none', unread === 0);
        const unreadTxt = document.getElementById('parentUnreadText');
        if (unreadTxt) unreadTxt.textContent = `${unread} unread notice${unread === 1 ? '' : 's'}`;

        const bar = document.getElementById('parentNotificationsBar');
        if (bar) {
            bar.innerHTML = unreadList.map(n => `
                <div class="alert alert-info py-2 small mb-2"><strong>${escapeHtml(n.title)}:</strong> ${escapeHtml(n.message)}</div>
            `).join('');
            if (unread === 0) bar.classList.add('d-none');
        }

        const children = data.children || [];
        const pillsBox = document.getElementById('parentChildPills');
        if (!children.length) {
            if (pillsBox) pillsBox.innerHTML = '<span class="small text-muted">No linked children</span>';
            document.getElementById('parentActiveChildSummary').innerHTML = '<div class="card-clean p-4 text-muted">No students linked to this parent account yet.</div>';
            return;
        }
        if (state.parentChildId) {
            const foundIdx = children.findIndex(c => c.student.id === state.parentChildId);
            state.parentChildIdx = foundIdx >= 0 ? foundIdx : 0;
        } else if (state.parentChildIdx >= children.length) {
            state.parentChildIdx = 0;
        }
        state.parentChildId = children[state.parentChildIdx].student.id;
        renderParentChildPills(children);
        await renderActiveParentChild();
    } catch (err) { showToast(err.message, 'error'); }
}

function renderParentChildPills(children) {
    const pillsBox = document.getElementById('parentChildPills');
    if (!pillsBox) return;
    pillsBox.innerHTML = children.map(c => {
        const st = c.student;
        const active = st.id === state.parentChildId;
        return `<button type="button" class="parent-child-pill ${active ? 'active' : ''}" onclick="selectParentChild(${st.id})">
            <span class="fw-bold">${escapeHtml(st.name)}</span>
            <span class="opacity-75 small ms-1">${escapeHtml(st.class_name || '')} ${escapeHtml(st.section || '')}</span>
        </button>`;
    }).join('');
}

function selectParentChild(studentId) {
    const children = state.parentData?.children || [];
    const idx = children.findIndex(c => c.student.id === studentId);
    if (idx < 0) return;
    state.parentChildIdx = idx;
    state.parentChildId = studentId;
    renderParentChildPills(children);
    renderActiveParentChild();
}

function renderParentLeavesTable() {
    const tbody = document.getElementById('parentLeavesBody');
    if (!tbody) return;
    tbody.innerHTML = (state.parentLeavesCache || []).map(l => `
        <tr>
            <td class="fw-semibold small">${escapeHtml(l.student_name)}</td>
            <td class="small text-nowrap">${escapeHtml(l.from_date)} → ${escapeHtml(l.to_date)}</td>
            <td class="small">${escapeHtml(String(l.reason || '').replace(/^\[Parent Request\]\s*/i, ''))}</td>
            <td>${statusBadge(l.status)}${l.admin_remarks ? `<div class="text-muted mt-1" style="font-size:11px;">${escapeHtml(l.admin_remarks)}</div>` : ''}</td>
        </tr>
    `).join('') || '<tr><td colspan="4">' + renderEmptyState('fa-envelope-open-text', 'No leave requests yet') + '</td></tr>';
}

async function renderActiveParentChild() {
    const c = state.parentData?.children?.[state.parentChildIdx];
    if (!c) return;
    const st = c.student; const stats = c.stats;
    document.getElementById('parentActiveChildSummary').innerHTML = `
        <div class="card-clean p-4">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
                <div class="d-flex align-items-center gap-3">
                    <div class="att-ring ${stats.detention_risk ? 'risk' : ''}" style="--pct:${stats.attendance_pct}"><span>${stats.attendance_pct}%</span></div>
                    <div>
                        <h5 class="fw-bold mb-0">${escapeHtml(st.name)} <span class="badge bg-light text-dark ms-1">${escapeHtml(c.relation || 'Child')}</span></h5>
                        <div class="small text-muted"><span class="code-pill me-1">${escapeHtml(st.enrollment)}</span> · ${escapeHtml(st.class_name || '-')} ${escapeHtml(st.section || '')}</div>
                        <div class="small text-muted">${stats.present_count} / ${stats.total_count} Lectures Attended</div>
                    </div>
                </div>
                ${stats.detention_risk ? '<span class="badge badge-contrast-danger p-2 px-3 rounded-pill">Detention Risk (&lt; 75%)</span>' : '<span class="badge badge-contrast-success p-2 px-3 rounded-pill">Good Standing</span>'}
            </div>
        </div>`;

    document.getElementById('parentChildDetails').innerHTML = `
        ${(c.remarks || []).length ? `<div class="mb-3"><div class="small fw-bold mb-1">Faculty Remarks:</div>${c.remarks.slice(0, 3).map(r => `<div class="small bg-light p-2 rounded mb-1">${escapeHtml(r.remark_text)} <span class="text-muted">— ${escapeHtml(r.teacher_name)}</span></div>`).join('')}</div>` : ''}
        <div class="table-responsive"><table class="table table-sm align-middle mb-0"><thead class="table-light"><tr><th>Date</th><th>Subject</th><th>Time</th><th>Status</th></tr></thead><tbody>
            ${(c.history || []).slice(0, 8).map(h => `<tr><td>${escapeHtml(h.attendance_date)}</td><td>${escapeHtml(h.subject_name)}</td><td>${escapeHtml(h.attendance_time ? formatTime12h(h.attendance_time) : '-')}</td><td>${statusBadge(h.status)}</td></tr>`).join('') || '<tr><td colspan="4" class="text-center text-muted py-2">No attendance records</td></tr>'}
        </tbody></table></div>`;

    await loadParentCalendar(st.id);
}

async function loadParentCalendar(studentId) {
    const cal = await apiFetch(`/api/parent/calendar?student_id=${studentId}&year=${state.parentCalYear}&month=${state.parentCalMonth}`);
    document.getElementById('parentCalTitle').textContent = `${cal.month_name} ${cal.year}`;

    const summary = { Present: 0, Absent: 0, Late: 0, Excused: 0 };
    (cal.days || []).forEach(d => { if (summary[d.status] !== undefined) summary[d.status] += 1; });
    const sumEl = document.getElementById('parentCalSummary');
    if (sumEl) {
        sumEl.innerHTML = `
            <span class="badge badge-contrast-success px-2 py-1">Present: ${summary.Present}</span>
            <span class="badge badge-contrast-danger px-2 py-1">Absent: ${summary.Absent}</span>
            <span class="badge badge-contrast-warning px-2 py-1">Late: ${summary.Late}</span>
            <span class="badge badge-contrast-info px-2 py-1">Excused: ${summary.Excused}</span>`;
    }

    const heads = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="cal-head">${d}</div>`).join('');
    const blanks = Array(cal.first_weekday).fill('<div class="cal-day empty"></div>').join('');
    const cells = cal.days.map(d => {
        const clickable = d.status !== 'Upcoming' && d.status !== 'Weekend';
        return `<div class="cal-day ${d.status} ${clickable ? 'clickable' : ''}" ${clickable ? `role="button" tabindex="0" onclick="openParentDayDetail(${studentId}, '${d.date}')"` : ''} title="${d.date}: ${d.status}">${d.day}</div>`;
    }).join('');
    document.getElementById('parentCalendarGrid').innerHTML = `<div class="cal-grid">${heads}${blanks}${cells}</div>`;
}

async function openParentDayDetail(studentId, targetDate) {
    document.getElementById('dayDetailModalTitle').textContent = `Attendance · ${formatShortDate(targetDate)}`;
    document.getElementById('dayDetailModalBody').innerHTML = '<div class="text-center text-muted py-3 small">Loading lecture details...</div>';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('dayDetailModal')).show();
    try {
        const res = await apiFetch(`/api/parent/calendar/day?student_id=${studentId}&target_date=${encodeURIComponent(targetDate)}`);
        const records = res.records || [];
        document.getElementById('dayDetailModalBody').innerHTML = records.length
            ? `<div class="list-group list-group-flush">${records.map(r => `
                <div class="list-group-item px-0 d-flex justify-content-between align-items-center gap-2">
                    <div>
                        <div class="fw-semibold small">${escapeHtml(r.subject_name)}</div>
                        <div class="text-muted" style="font-size:12px;">${escapeHtml(r.attendance_time ? formatTime12h(r.attendance_time) : '-')} · ${escapeHtml(r.method || '-')}</div>
                        ${r.remarks ? `<div class="small text-secondary mt-1">${escapeHtml(r.remarks)}</div>` : ''}
                    </div>
                    ${statusBadge(r.status)}
                </div>`).join('')}</div>`
            : renderEmptyState('fa-calendar-xmark', 'No attendance recorded on this date');
    } catch (err) {
        document.getElementById('dayDetailModalBody').innerHTML = `<div class="alert alert-danger py-2 small mb-0">${escapeHtml(err.message)}</div>`;
    }
}

function shiftParentMonth(delta) {
    state.parentCalMonth += delta;
    if (state.parentCalMonth > 12) { state.parentCalMonth = 1; state.parentCalYear += 1; }
    if (state.parentCalMonth < 1) { state.parentCalMonth = 12; state.parentCalYear -= 1; }
    const c = state.parentData?.children?.[state.parentChildIdx];
    if (c) loadParentCalendar(c.student.id);
}

async function markAllParentRead() {
    await apiFetch('/api/parent/notifications/read-all', { method: 'POST' });
    await loadParentPortal();
    showToast('All notices marked as read');
}

document.getElementById('pLeaveFrom')?.addEventListener('change', (e) => {
    const toEl = document.getElementById('pLeaveTo');
    if (toEl && e.target.value) {
        toEl.min = e.target.value;
        if (toEl.value && toEl.value < e.target.value) toEl.value = e.target.value;
    }
});

document.getElementById('parentLeaveForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const c = state.parentData?.children?.[state.parentChildIdx];
    if (!c) return;
    const fromDate = document.getElementById('pLeaveFrom').value;
    const toDate = document.getElementById('pLeaveTo').value;
    if (toDate < fromDate) return showToast('End date cannot be before start date.', 'error');
    try {
        await apiFetch('/api/parent/leaves', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ student_id: c.student.id, from_date: fromDate, to_date: toDate, reason: document.getElementById('pLeaveReason').value.trim() }),
        });
        document.getElementById('parentLeaveForm').reset();
        const lr = await apiFetch('/api/parent/leaves').catch(() => ({ items: [] }));
        state.parentLeavesCache = lr.items || [];
        renderParentLeavesTable();
        showToast('Leave request submitted for child!');
    } catch (err) { showToast(err.message, 'error'); }
});

// ── WebSocket ───────────────────────────────────────────────────────────────
function initWebSocket() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const badge = document.getElementById('wsBadge'); const text = document.getElementById('wsText');
    try {
        state.ws = new WebSocket(`${proto}//${location.host}/ws/attendance`);
        state.ws.onopen = () => { badge.className = 'ws-badge bg-success-subtle text-success'; badge.querySelector('.ws-dot').className = 'ws-dot bg-success'; text.textContent = 'Live'; badge.title = 'Live WebSocket feed connected'; };
        state.ws.onmessage = (evt) => {
            try {
                const d = JSON.parse(evt.data);
                if (d.event === 'classroom_scan') {
                    if (state.user?.role === 'student') loadStudentPortal();
                    else if (state.user?.role === 'parent') loadParentPortal();
                    else if (state.user?.role === 'admin') { loadAdminDashboard(); loadTodayClassAttendance(); }
                    else { loadDashboard(); loadTodayClassAttendance(); }
                }
            } catch (_) {}
        };
        state.ws.onclose = () => { badge.className = 'ws-badge bg-warning-subtle text-warning'; badge.querySelector('.ws-dot').className = 'ws-dot bg-warning'; text.textContent = 'Offline'; badge.title = 'Reconnecting to live feed...'; setTimeout(() => { if (state.token) initWebSocket(); }, 4000); };
    } catch (_) {}
}

function parseIntOrNull(v) { const n = parseInt(v, 10); return Number.isNaN(n) ? null : n; }
function escapeHtml(s) { return s === null || s === undefined ? '' : String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

let activeQuickStudent = null;

async function openStudentQuickView(studentId) {
    if (!studentId) return;
    try {
        const data = await apiFetch(`/api/students/${studentId}/summary`);
        const st = data.student;
        const stats = data.stats;
        activeQuickStudent = st;

        document.getElementById('qvName').textContent = st.name || '-';
        document.getElementById('qvMeta').textContent = `${st.enrollment} · ${st.class_name || '-'} ${st.section || ''} · ${humanFaceStatus(st.face_scan_status)}`;
        const qvAv = document.getElementById('qvAvatar');
        if (st.image_path) {
            const initials = escapeHtml(getInitials(st.name, 'S'));
            qvAv.innerHTML = `<img src="/uploads/${encodeURIComponent(st.image_path)}" alt="${escapeHtml(st.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" onerror="this.parentElement.textContent='${initials}'">`;
        } else {
            qvAv.textContent = getInitials(st.name, 'S');
        }
        document.getElementById('qvPct').textContent = `${stats.attendance_pct}%`;
        document.getElementById('qvPct').className = `fs-4 fw-bold ${stats.detention_risk ? 'text-danger' : 'text-success'}`;
        document.getElementById('qvCounts').textContent = `${stats.present_count} / ${stats.total_count} lectures`;

        document.getElementById('qvHistory').innerHTML = (data.history || []).slice(0, 8).map(h => `
            <div class="d-flex justify-content-between small p-2 border-bottom">
                <span>${escapeHtml(h.attendance_date)} · ${escapeHtml(h.subject_name)}</span>
                ${statusBadge(h.status)}
            </div>
        `).join('') || '<div class="text-muted small">No attendance records yet</div>';

        document.getElementById('qvRemarks').innerHTML = (data.remarks || []).slice(0, 6).map(r => `
            <div class="p-2 rounded bg-light mb-1 small">
                <div class="fw-semibold">${escapeHtml(r.remark_text)}</div>
                <div class="text-muted" style="font-size:11px;">${escapeHtml(r.remark_type)} · ${escapeHtml(r.created_at)}</div>
            </div>
        `).join('') || '<div class="text-muted small">No remarks yet</div>';

        bootstrap.Modal.getOrCreateInstance(document.getElementById('studentQuickViewModal')).show();
    } catch (err) { showToast(err.message, 'error'); }
}

async function quickMarkStudentToday(status) {
    if (!activeQuickStudent) return;
    let activeSubjectId = null;
    const attVisible = !document.getElementById('view-attendance-hub')?.classList.contains('d-none');
    if (attVisible) {
        const manualVisible = !document.getElementById('subtab-att-manual')?.classList.contains('d-none');
        activeSubjectId = parseIntOrNull(document.getElementById(manualVisible ? 'manualSubjectId' : 'scanSubjectId')?.value);
    }
    try {
        await apiFetch('/api/attendance/manual', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                student_id: activeQuickStudent.id,
                class_id: activeQuickStudent.class_id || null,
                subject_id: activeSubjectId,
                teacher_id: state.user?.id || null,
                attendance_date: getLocalISODate(),
                status,
            }),
        });
        showToast(`Marked ${activeQuickStudent.name} as ${status} today!`);
        await openStudentQuickView(activeQuickStudent.id);
    } catch (err) { showToast(err.message, 'error'); }
}

document.getElementById('qvRemarkForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeQuickStudent) return;
    try {
        await apiFetch('/api/remarks', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                student_id: activeQuickStudent.id,
                remark_type: document.getElementById('qvRemarkType').value,
                remark_text: document.getElementById('qvRemarkText').value.trim(),
            }),
        });
        document.getElementById('qvRemarkText').value = '';
        showToast('Remark posted!');
        await openStudentQuickView(activeQuickStudent.id);
    } catch (err) { showToast(err.message, 'error'); }
});

let clockStarted = false;
function startTopbarClock() {
    if (clockStarted) return;
    clockStarted = true;
    const tick = () => {
        const now = new Date();
        const dEl = document.getElementById('topbarDate');
        const tEl = document.getElementById('topbarTime');
        if (dEl) dEl.textContent = now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
        if (tEl) tEl.textContent = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    };
    tick();
    setInterval(tick, 15000);
}

// ── Profile & Change Password ───────────────────────────────────────────────
function openProfileModal() {
    if (!state.user) return;
    document.getElementById('profName').textContent = state.user.name || '-';
    document.getElementById('profEmail').textContent = state.user.email || '-';
    document.getElementById('profRole').textContent = (state.user.role || 'user').toUpperCase();
    const extraParts = [];
    if (state.user.department) extraParts.push(`Dept / Class: ${state.user.department}`);
    if (state.user.phone) extraParts.push(`Phone: ${state.user.phone}`);
    document.getElementById('profExtra').textContent = extraParts.join(' · ');
    const enEl = document.getElementById('profEditName');
    const phEl = document.getElementById('profEditPhone');
    if (enEl) enEl.value = state.user.name || '';
    if (phEl) phEl.value = state.user.phone || '';
    document.getElementById('pwError').classList.add('d-none');
    document.getElementById('changePasswordForm').reset();
    new bootstrap.Modal(document.getElementById('profileModal')).show();
}

document.getElementById('editProfileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('profSaveBtn');
    const name = document.getElementById('profEditName').value.trim();
    const phone = document.getElementById('profEditPhone').value.trim();
    if (!name) return showToast('Name cannot be empty.', 'error');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
        const updated = await apiFetch('/api/auth/me', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, phone: phone || null }),
        });
        state.user = { ...state.user, ...updated };
        localStorage.setItem('tm_user', JSON.stringify(state.user));
        document.getElementById('profName').textContent = state.user.name || '-';
        const extraParts = [];
        if (state.user.department) extraParts.push(`Dept / Class: ${state.user.department}`);
        if (state.user.phone) extraParts.push(`Phone: ${state.user.phone}`);
        document.getElementById('profExtra').textContent = extraParts.join(' · ');
        const sideName = document.getElementById('sidebarUserName');
        if (sideName) sideName.textContent = state.user.name;
        const dashAv = document.getElementById('dashAvatar');
        if (dashAv) dashAv.textContent = getInitials(state.user.name, 'T');
        const stAv = document.getElementById('stAvatar');
        if (stAv) stAv.textContent = getInitials(state.user.name, 'S');
        ['adminWelcomeName', 'dashWelcomeName', 'stWelcomeName'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = state.user.name;
        });
        showToast('Profile updated!');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Save Profile';
    }
});

document.getElementById('changePasswordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('pwError');
    const btn = document.getElementById('pwSubmitBtn');
    errEl.classList.add('d-none');
    const cur = document.getElementById('pwCurrent').value;
    const nw = document.getElementById('pwNew').value;
    const conf = document.getElementById('pwConfirm').value;
    if (nw !== conf) {
        errEl.textContent = 'New password and confirm password do not match.';
        errEl.classList.remove('d-none');
        return;
    }
    btn.disabled = true;
    btn.textContent = 'Updating...';
    try {
        const res = await apiFetch('/api/auth/change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ current_password: cur, new_password: nw }),
        });
        bootstrap.Modal.getInstance(document.getElementById('profileModal')).hide();
        showToast(res.message || 'Password updated!');
    } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('d-none');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-key me-1"></i>Update Password';
    }
});

function handleLandingAuthClick() {
    if (state.token && state.user) enterApp();
    else openLoginModal();
}

function updateLandingAuthButton() {
    const btn = document.getElementById('landingAuthBtn');
    if (!btn) return;
    const uiDict = I18N_UI[state.lang] || I18N_UI.en;
    if (state.token && state.user) {
        btn.innerHTML = `<i class="fas fa-gauge-high me-1"></i> Open ${escapeHtml(state.user.role.toUpperCase())} Portal`;
    } else {
        btn.innerHTML = `<i class="fas fa-sign-in-alt me-1"></i> <span>${escapeHtml(uiDict['nav.signin'] || 'Sign In')}</span>`;
    }
}

// ── Sprint A: Interactive Hero Sample Scan, Live 75% Slider & Scroll Motion ─
let _heroScanRunning = false;

function runHeroSampleScan(btnEl = null) {
    const stage = document.getElementById('heroPhotoStage');
    if (!stage || _heroScanRunning) return;
    _heroScanRunning = true;
    const boxes = Array.from(stage.querySelectorAll('.hero-bbox'));
    const btn = btnEl || document.getElementById('heroRunScanBtn');
    const matchedEl = document.getElementById('heroMatchedVal');
    const rateEl = document.getElementById('heroRateVal');
    const pendingEl = document.getElementById('heroPendingVal');
    const noteEl = document.getElementById('heroUnmatchedNote');

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Scanning…</span>';
    }
    if (noteEl) noteEl.classList.add('d-none');
    boxes.forEach(b => b.classList.remove('is-visible'));
    stage.classList.remove('is-scanning');
    void stage.offsetWidth;
    stage.classList.add('is-scanning');

    if (matchedEl) matchedEl.textContent = `0 / ${boxes.length}`;
    if (rateEl) rateEl.textContent = '0.0%';
    if (pendingEl) pendingEl.textContent = 'Scanning';

    let matched = 0;
    let warnCount = 0;
    boxes.forEach((box, idx) => {
        setTimeout(() => {
            box.classList.add('is-visible');
            if (box.classList.contains('is-warn')) warnCount += 1;
            else matched += 1;
            if (matchedEl) matchedEl.textContent = `${matched} / ${boxes.length}`;
            if (rateEl) rateEl.textContent = `${((matched / boxes.length) * 100).toFixed(1)}%`;
            if (pendingEl) pendingEl.textContent = warnCount ? `${warnCount} Left` : '0 Left';
            if (idx === boxes.length - 1) {
                stage.classList.remove('is-scanning');
                if (noteEl && warnCount > 0) noteEl.classList.remove('d-none');
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fas fa-rotate"></i><span>Replay Scan</span>';
                }
                _heroScanRunning = false;
            }
        }, 260 + idx * 170);
    });
}

function updateLandingPredictor(rawDelta) {
    const delta = parseInt(rawDelta, 10) || 0;
    const basePres = 20;
    const baseTot = 28;
    const newTot = baseTot + Math.abs(delta);
    const newPres = delta >= 0 ? basePres + delta : basePres;
    const pct = newTot > 0 ? Math.round((newPres / newTot) * 1000) / 10 : 0;

    const actionEl = document.getElementById('landPredAction');
    const pctEl = document.getElementById('landPredPct');
    const barEl = document.getElementById('landPredBar');
    const badgeEl = document.getElementById('landPredBadge');
    const countsEl = document.getElementById('landPredCounts');

    if (actionEl) {
        if (delta === 0) actionEl.textContent = 'Current standing (no change)';
        else if (delta > 0) actionEl.textContent = `Attend next +${delta} consecutive class${delta === 1 ? '' : 'es'}`;
        else actionEl.textContent = `Miss next ${Math.abs(delta)} class${Math.abs(delta) === 1 ? '' : 'es'}`;
    }
    if (pctEl) pctEl.textContent = `${pct.toFixed(1)}%`;
    if (countsEl) countsEl.textContent = `${newPres} / ${newTot} lectures`;
    if (barEl) {
        barEl.style.width = `${Math.min(100, pct)}%`;
        barEl.className = `h-100 ${pct >= 75 ? 'bg-success' : 'bg-danger'}`;
    }
    if (badgeEl) {
        if (pct >= 75) {
            badgeEl.className = 'landing-pred-status is-safe';
            badgeEl.innerHTML = `<i class="fas fa-circle-check"></i><span>Safe (${pct.toFixed(1)}%)</span>`;
        } else {
            const need = Math.max(1, Math.ceil((0.75 * newTot - newPres) / 0.25));
            badgeEl.className = 'landing-pred-status is-risk';
            badgeEl.innerHTML = `<i class="fas fa-triangle-exclamation"></i><span>Need +${need} class${need === 1 ? '' : 'es'}</span>`;
        }
    }
}

function initScrollReveals() {
    const items = document.querySelectorAll('.tm-reveal');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        items.forEach(el => el.classList.add('tm-revealed'));
        return;
    }
    const obs = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('tm-revealed');
                obs.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });
    items.forEach(el => obs.observe(el));
}

(async function boot() {
    applyTheme(localStorage.getItem('tm_theme') || 'light');
    showSpotlight('teacher', document.querySelector('.spotlight-tab'));
    setLanguage(state.lang);
    updateLandingPredictor(document.getElementById('landPredSlider')?.value ?? 4);
    initScrollReveals();
    // Auto-show initial detection boxes cleanly on first view
    setTimeout(() => {
        document.querySelectorAll('#heroPhotoStage .hero-bbox').forEach((b, i) => {
            setTimeout(() => b.classList.add('is-visible'), i * 80);
        });
    }, 350);
    if (state.token && state.user) {
        try {
            state.user = await apiFetch('/api/auth/me');
            localStorage.setItem('tm_user', JSON.stringify(state.user));
            updateLandingAuthButton();
            await enterApp(parseRouteHash());
            return;
        } catch (_) {
            state.token = null; state.user = null;
            localStorage.removeItem('tm_token'); localStorage.removeItem('tm_user');
        }
    }
    updateLandingAuthButton();
})();
