const API_BASE = 'http://localhost:3001/api';

// 1. Live state (loaded from MySQL API; offline queue stored in localStorage)
let STUDENTS = [];
let records = [];
let auditLogs = [];
let isOffline = false;
let offlineQueue = JSON.parse(localStorage.getItem('rams_queue') || '[]');
let duplicatesBlocked = Number(localStorage.getItem('rams_duplicates') || 0);
let activeEdit = null;

// 2. DOM element references
const subjectSelect = document.getElementById('subjectSelect');
const dateInput = document.getElementById('dateInput');
const rosterBody = document.getElementById('rosterBody');
const submitBtn = document.getElementById('submitBtn');
const markAllPresentBtn = document.getElementById('markAllPresentBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const networkPill = document.getElementById('networkPill');
const toggleOfflineBtn = document.getElementById('toggleOfflineBtn');
const syncQueueBtn = document.getElementById('syncQueueBtn');
const feedbackBanner = document.getElementById('feedbackBanner');

// Auth DOM references
const loginScreen = document.getElementById('loginScreen');
const appContent = document.getElementById('appContent');
const studentDashboard = document.getElementById('studentDashboard');
const loginForm = document.getElementById('loginForm');
const loginUsername = document.getElementById('loginUsername');
const loginPassword = document.getElementById('loginPassword');
const loginError = document.getElementById('loginError');
const studentLogoutBtn = document.getElementById('studentLogoutBtn');
const facultyLogoutBtn = document.getElementById('facultyLogoutBtn');

// Default date picker to today
dateInput.value = new Date().toISOString().split('T')[0];

// Helper: Persist offline queue & duplicate counter in localStorage
function saveLocalCounters() {
    localStorage.setItem('rams_queue', JSON.stringify(offlineQueue));
    localStorage.setItem('rams_duplicates', String(duplicatesBlocked));
    updateMetrics();
}

// Helper: Show inline feedback banner
let bannerTimer;
function showBanner(message, type = 'success') {
    feedbackBanner.textContent = message;
    feedbackBanner.className = `banner banner-${type} show`;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => feedbackBanner.classList.remove('show'), 4500);
}

// Update the 4 live TQM reliability metric cards and Sync Queue button
function updateMetrics() {
    document.getElementById('metricSessions').textContent = records.length;
    document.getElementById('metricDuplicates').textContent = duplicatesBlocked;
    document.getElementById('metricQueue').textContent = offlineQueue.length;
    document.getElementById('metricEdits').textContent = auditLogs.length;

    if (offlineQueue.length > 0) {
        syncQueueBtn.style.display = 'inline-flex';
        syncQueueBtn.textContent = `Sync Queue (${offlineQueue.length})`;
    } else {
        syncQueueBtn.style.display = 'none';
    }
}

// Load students, saved sessions, and audit logs from MySQL API
async function loadFromServer() {
    try {
        const [studentsRes, recordsRes, auditsRes] = await Promise.all([
            fetch(`${API_BASE}/students`),
            fetch(`${API_BASE}/attendance`),
            fetch(`${API_BASE}/audit-logs`)
        ]);

        if (!studentsRes.ok || !recordsRes.ok || !auditsRes.ok) {
            throw new Error('One or more API endpoints returned an error.');
        }

        STUDENTS = await studentsRes.json();
        records = await recordsRes.json();
        auditLogs = await auditsRes.json();

        renderRoster();
        renderRecords();
        renderSummary();
        renderAuditTrail();
        updateMetrics();
    } catch (err) {
        console.error('API load error:', err);
        showBanner('Could not connect to backend API at localhost:3000. Make sure node server.js is running.', 'danger');
    }
}

// Render student roster with pill-style Present / Absent toggle buttons
function renderRoster() {
    if (STUDENTS.length === 0) {
        rosterBody.innerHTML = '<tr><td colspan="3" class="empty-state">No students loaded from database.</td></tr>';
        return;
    }

    rosterBody.innerHTML = STUDENTS.map(student => `
    <tr>
      <td><strong>${student.roll}</strong></td>
      <td>${student.name}</td>
      <td>
        <div class="status-toggle" data-roll="${student.roll}" data-status="Present">
          <button type="button" class="toggle-btn active-present" onclick="setStudentStatus(this, 'Present')">Present</button>
          <button type="button" class="toggle-btn" onclick="setStudentStatus(this, 'Absent')">Absent</button>
        </div>
      </td>
    </tr>
  `).join('');
}

window.setStudentStatus = function (btn, status) {
    const group = btn.parentElement;
    group.dataset.status = status;
    const [presentBtn, absentBtn] = group.querySelectorAll('.toggle-btn');
    presentBtn.classList.toggle('active-present', status === 'Present');
    absentBtn.classList.toggle('active-absent', status === 'Absent');
};

// Render submitted sessions from MySQL
function renderRecords() {
    const container = document.getElementById('recordsContainer');
    if (records.length === 0) {
        container.innerHTML = '<p class="empty-state">No attendance sessions saved yet. Submit one above to get started.</p>';
        return;
    }

    container.innerHTML = records.map((rec, rIdx) => {
        const presentCount = rec.entries.filter(e => e.status === 'Present').length;
        const absentCount = rec.entries.length - presentCount;
        const percent = rec.entries.length > 0 ? Math.round((presentCount / rec.entries.length) * 100) : 0;

        return `
      <div class="record-card">
        <div class="record-header">
          <div class="record-title">${rec.subject} &bull; ${rec.date}</div>
          <div class="record-stats">
            <span>Present: <strong>${presentCount}</strong></span>
            <span>Absent: <strong>${absentCount}</strong></span>
            <span>Attendance: <strong>${percent}%</strong></span>
            <span>Saved at ${rec.savedAt}</span>
          </div>
        </div>
        <div class="table-wrap" style="border: none; border-radius: 0;">
          <table>
            <thead>
              <tr>
                <th>Roll No.</th>
                <th>Student Name</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${rec.entries.map((entry, sIdx) => `
                <tr>
                  <td>${entry.roll}</td>
                  <td>${entry.name}</td>
                  <td>
                    <span class="badge ${entry.status === 'Present' ? 'badge-present' : 'badge-absent'}">
                      ${entry.status}
                    </span>
                  </td>
                  <td>
                    <button class="btn btn-outline btn-sm" onclick="openEditModal(${rIdx}, ${sIdx})">Edit</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    }).join('');
}

// Render Attendance % Summary
function renderSummary() {
    const body = document.getElementById('summaryBody');
    if (records.length === 0 || STUDENTS.length === 0) {
        body.innerHTML = '<tr><td colspan="7" class="empty-state">Submit at least one session to view student attendance percentages.</td></tr>';
        return;
    }

    body.innerHTML = STUDENTS.map(student => {
        let total = 0;
        let present = 0;

        records.forEach(rec => {
            const entry = rec.entries.find(e => e.roll === student.roll);
            if (entry) {
                total++;
                if (entry.status === 'Present') present++;
            }
        });

        const absent = total - present;
        const percent = total > 0 ? Math.round((present / total) * 100) : 0;
        const isAtRisk = percent < 75;

        return `
      <tr>
        <td><strong>${student.roll}</strong></td>
        <td>${student.name}</td>
        <td>${total}</td>
        <td>${present}</td>
        <td>${absent}</td>
        <td><strong>${percent}%</strong></td>
        <td>
          <span class="badge ${isAtRisk ? 'badge-absent' : 'badge-present'}">
            ${isAtRisk ? 'Below 75% (At Risk)' : 'Eligible'}
          </span>
        </td>
      </tr>
    `;
    }).join('');
}

// Render the immutable Audit Trail table
function renderAuditTrail() {
    const body = document.getElementById('auditBody');
    if (auditLogs.length === 0) {
        body.innerHTML = '<tr><td colspan="5" class="empty-state">No audited edits recorded yet.</td></tr>';
        return;
    }

    body.innerHTML = auditLogs.map(log => `
    <tr>
      <td>${log.timestamp}</td>
      <td>${log.session}</td>
      <td>${log.student}</td>
      <td><strong>${log.oldStatus} → ${log.newStatus}</strong></td>
      <td>${log.reason}</td>
    </tr>
  `).join('');
}

// Mark All Present helper
markAllPresentBtn.addEventListener('click', () => {
    document.querySelectorAll('.status-toggle').forEach(group => {
        group.dataset.status = 'Present';
        const [presentBtn, absentBtn] = group.querySelectorAll('.toggle-btn');
        presentBtn.classList.add('active-present');
        absentBtn.classList.remove('active-absent');
    });
    showBanner('All students set to Present. Click Submit Attendance to save.', 'success');
});

// Export saved attendance records to CSV
exportCsvBtn.addEventListener('click', () => {
    if (records.length === 0) {
        showBanner('No saved attendance records to export yet.', 'warning');
        return;
    }

    const headers = ['Date', 'Subject', 'Roll No', 'Student Name', 'Status', 'Saved Time'];
    const rows = [headers.join(',')];

    records.forEach(rec => {
        rec.entries.forEach(entry => {
            rows.push([
                rec.date,
                `"${rec.subject}"`,
                entry.roll,
                `"${entry.name}"`,
                entry.status,
                `"${rec.savedAt}"`
            ].join(','));
        });
    });

    const csvBlob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(csvBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance-records-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showBanner('Exported all saved attendance sessions to CSV.', 'success');
});

// Submit Attendance Handler (POST /api/attendance with offline queue fallback)
submitBtn.addEventListener('click', async () => {
    const subject = subjectSelect.value;
    const date = dateInput.value;

    if (!date) {
        showBanner('Please select a valid session date before submitting.', 'danger');
        return;
    }

    const statusGroups = document.querySelectorAll('.status-toggle');
    const entries = STUDENTS.map((student, idx) => ({
        roll: student.roll,
        status: statusGroups[idx].dataset.status
    }));

    const payload = { subject, date, entries };

    // TQM Double-Submit Lock
    submitBtn.disabled = true;
    submitBtn.textContent = 'Validating & Saving...';

    if (isOffline) {
        const key = `${subject}|${date}`;
        const alreadyQueued = offlineQueue.some(r => `${r.subject}|${r.date}` === key);
        if (alreadyQueued) {
            duplicatesBlocked++;
            saveLocalCounters();
            showBanner(`Duplicate Blocked (Poka-Yoke): "${subject}" (${date}) is already in the offline queue.`, 'danger');
        } else {
            offlineQueue.push(payload);
            saveLocalCounters();
            showBanner(`Offline Mode: "${subject}" (${date}) queued safely in localStorage.`, 'warning');
        }
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Attendance';
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/attendance`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (res.status === 409) {
            duplicatesBlocked++;
            saveLocalCounters();
            showBanner(data.error, 'danger');
        } else if (!res.ok) {
            showBanner(data.error || 'Failed to save attendance.', 'danger');
        } else {
            await loadFromServer();
            showBanner(`Saved to MySQL: Attendance recorded for "${subject}" on ${date}.`, 'success');
        }
    } catch (err) {
        console.error('Network error, queueing offline:', err);
        offlineQueue.push(payload);
        saveLocalCounters();
        showBanner('Backend unreachable — queued safely in localStorage for later sync.', 'warning');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Attendance';
    }
});

// Toggle Simulated Offline / Online state
toggleOfflineBtn.addEventListener('click', () => {
    isOffline = !isOffline;
    const offlineStatusText = document.getElementById('statusOfflineText');

    if (isOffline) {
        networkPill.textContent = '● Offline';
        networkPill.className = 'status-pill status-offline';
        toggleOfflineBtn.textContent = 'Go Back Online';
        offlineStatusText.textContent = 'Offline simulation active. New submissions are queued safely in localStorage until synced.';
        showBanner('Switched to Offline Mode. Submissions will be queued locally.', 'warning');
    } else {
        networkPill.textContent = '● Online';
        networkPill.className = 'status-pill status-online';
        toggleOfflineBtn.textContent = 'Simulate Offline';
        offlineStatusText.textContent = 'Online. Submissions save directly to MySQL; if offline, they queue safely in browser storage.';
        showBanner('Back Online! You can now sync any queued sessions.', 'success');
    }
});

// Sync queued offline submissions to MySQL
syncQueueBtn.addEventListener('click', async () => {
    if (isOffline) {
        showBanner('Cannot sync while offline. Switch back online first.', 'danger');
        return;
    }

    let synced = 0;
    let blocked = 0;
    const remaining = [];

    for (const item of offlineQueue) {
        try {
            const res = await fetch(`${API_BASE}/attendance`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(item)
            });

            if (res.ok) {
                synced++;
            } else if (res.status === 409) {
                blocked++;
                duplicatesBlocked++;
            } else {
                remaining.push(item);
            }
        } catch {
            remaining.push(item);
        }
    }

    offlineQueue = remaining;
    saveLocalCounters();
    await loadFromServer();
    showBanner(`Sync complete: ${synced} saved to MySQL, ${blocked} duplicate(s) blocked.`, 'success');
});

// TQM Audit Edit Modal (PUT /api/attendance/:entryId)
window.openEditModal = function (recordIndex, studentIndex) {
    activeEdit = { recordIndex, studentIndex };
    const rec = records[recordIndex];
    const entry = rec.entries[studentIndex];

    document.getElementById('editModalSub').textContent = `${entry.name} (${entry.roll}) • ${rec.subject} • ${rec.date}`;
    document.getElementById('editStatusSelect').value = entry.status;
    document.getElementById('editReasonInput').value = '';
    document.getElementById('modalError').style.display = 'none';
    document.getElementById('editModal').classList.add('open');
};

document.getElementById('cancelEditBtn').addEventListener('click', () => {
    document.getElementById('editModal').classList.remove('open');
    activeEdit = null;
});

document.getElementById('saveEditBtn').addEventListener('click', async () => {
    const reason = document.getElementById('editReasonInput').value.trim();
    const newStatus = document.getElementById('editStatusSelect').value;
    const errorEl = document.getElementById('modalError');

    if (!reason) {
        errorEl.style.display = 'block';
        return;
    }

    const { recordIndex, studentIndex } = activeEdit;
    const entry = records[recordIndex].entries[studentIndex];

    try {
        const res = await fetch(`${API_BASE}/attendance/${entry.entryId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ newStatus, reason })
        });

        const data = await res.json();
        if (!res.ok) {
            showBanner(data.error || 'Failed to save audited edit.', 'danger');
            return;
        }

        document.getElementById('editModal').classList.remove('open');
        await loadFromServer();
        showBanner(`Audited edit saved to MySQL: ${entry.name} → ${newStatus}.`, 'success');
    } catch (err) {
        console.error('Audit edit error:', err);
        showBanner('Network error while saving audited edit.', 'danger');
    }
});

// ================= AUTHENTICATION (FACULTY & STUDENT) =================
function getCurrentUser() {
    return JSON.parse(localStorage.getItem('amsUser') || 'null');
}

function showViewForUser(user) {
    if (!user) {
        loginScreen.style.display = 'grid';
        appContent.style.display = 'none';
        studentDashboard.style.display = 'none';
        return;
    }

    loginScreen.style.display = 'none';

    if (user.role === 'faculty') {
        appContent.style.display = 'block';
        studentDashboard.style.display = 'none';
        loadFromServer();
    } else {
        appContent.style.display = 'none';
        studentDashboard.style.display = 'block';
        loadStudentDashboard(user);
    }
}

async function loadStudentDashboard(user) {
    document.getElementById('studentWelcome').textContent =
        `Welcome, ${user.fullName} (${user.roll})`;

    const tbody = document.getElementById('studentRecordsBody');
    const summary = document.getElementById('studentSummary');
    summary.textContent = 'Loading attendance...';
    tbody.innerHTML = '';

    try {
        const res = await fetch(`${API_BASE}/attendance/student/${user.roll}`);
        const data = await res.json();

        if (!res.ok) {
            summary.textContent = data.message || 'Could not load attendance.';
            return;
        }

        summary.innerHTML =
            `<strong>Overall:</strong> ${data.percentage}% &nbsp;|&nbsp; ` +
            `<strong>Present:</strong> ${data.present} &nbsp;|&nbsp; ` +
            `<strong>Absent:</strong> ${data.absent} &nbsp;|&nbsp; ` +
            `<strong>Total:</strong> ${data.total}`;

        tbody.innerHTML = data.records.length
            ? data.records.map(r => `
                <tr>
                    <td>${r.session ? r.session.session_date : '-'}</td>
                    <td>${r.session ? r.session.subject : '-'}</td>
                    <td>
                        <span class="badge ${r.status === 'Present' ? 'badge-present' : 'badge-absent'}">
                            ${r.status}
                        </span>
                    </td>
                </tr>
            `).join('')
            : '<tr><td colspan="3" class="empty-state">No attendance records yet.</td></tr>';
    } catch (err) {
        console.error('Student dashboard error:', err);
        summary.textContent = 'Cannot reach backend server. Make sure node server.js is running.';
    }
}

function handleLogout() {
    localStorage.removeItem('amsUser');
    loginForm.reset();
    loginError.textContent = '';
    showViewForUser(null);
}

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = loginUsername.value.trim();
    const password = loginPassword.value.trim();
    loginError.textContent = '';

    try {
        const res = await fetch(`${API_BASE}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (!res.ok) {
            loginError.textContent = data.message || 'Invalid username or password.';
            return;
        }

        localStorage.setItem('amsUser', JSON.stringify(data));
        showViewForUser(data);
    } catch (err) {
        console.error('Login error:', err);
        loginError.textContent = 'Cannot reach server. Is node server.js running?';
    }
});

studentLogoutBtn.addEventListener('click', handleLogout);
if (facultyLogoutBtn) {
    facultyLogoutBtn.addEventListener('click', handleLogout);
}

// Initial check on page load: restore active session or show login screen
showViewForUser(getCurrentUser());