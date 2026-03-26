/**
 * ui.js — UI Rendering Module
 */

// --- Navigation ---
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const page = document.getElementById('page-' + name);
  const nav = document.querySelector(`.nav-item[data-page="${name}"]`);
  if (!page || !nav) return;

  page.classList.add('active');
  nav.classList.add('active');
  document.getElementById('dynamic-page-title').textContent =
    name.charAt(0).toUpperCase() + name.slice(1);

  if (name === 'dashboard') Dashboard.render();
  if (name === 'students') Students.render();
  if (name === 'records') Records.render();
  if (name === 'reports') Reports.render();
  if (name === 'scan') Scan.updateLog();
}

// --- Notification ---
function notify(msg, type = 'success') {
  const el = document.getElementById('notification');
  el.textContent = msg;
  el.className = `notification show ${type}`;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 3000);
}

// --- Modals ---
function openModal(name) {
  document.getElementById('modal-' + name).classList.add('open');
  if (name === 'addStudent') {
    document.getElementById('reg-name').value = '';
    document.getElementById('reg-id').value = '';
    document.getElementById('reg-class').value = '';
    RegCam.clear();
    populateClasses();
  }
}

function closeModal(name) {
  document.getElementById('modal-' + name).classList.remove('open');
  if (name === 'addStudent') RegCam.stop();
}

function populateClasses() {
  const ids = ['scan-class', 'filter-class', 'student-class-filter'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const val = el.value;
    el.innerHTML = '<option value="">All Classes</option>';
    DB.classes.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      el.appendChild(opt);
    });
    // Restore previous selection if still valid
    if ([...el.options].some(o => o.value === val)) el.value = val;
  });
  // Also populate the class datalist for registration form
  const dl = document.getElementById('class-datalist');
  if (dl) {
    dl.innerHTML = '';
    DB.classes.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      dl.appendChild(opt);
    });
  }
}

// --- Dashboard ---
const Dashboard = {
  render() {
    const total = DB.students.length;
    const todayRecs = DB.getTodayRecords();
    const present = todayRecs.filter(r => r.status === 'on-time').length;
    const late = todayRecs.filter(r => r.status === 'late').length;
    const absent = Math.max(0, total - present - late);

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-present').textContent = present;
    document.getElementById('stat-late').textContent = late;
    document.getElementById('stat-absent').textContent = absent;
    document.getElementById('stat-present-pct').textContent =
      total ? `${Math.round((present + late) / total * 100)}% Rate` : '0% Rate';

    // Progress bars
    const p = total ? Math.round(present / total * 100) : 0;
    const l = total ? Math.round(late / total * 100) : 0;
    const a = total ? Math.round(absent / total * 100) : 0;

    document.getElementById('pct-ontime').textContent = p + '%';
    document.getElementById('bar-ontime').style.width = p + '%';
    document.getElementById('pct-late').textContent = l + '%';
    document.getElementById('bar-late').style.width = l + '%';
    document.getElementById('pct-absent').textContent = a + '%';
    document.getElementById('bar-absent').style.width = a + '%';

    // Recent timeline — last 5 attendance records
    const tl = document.getElementById('recent-timeline');
    const rec = [...DB.attendance].slice(-5).reverse();
    if (!rec.length) {
      tl.innerHTML = '<div class="empty-state"><p>No activity yet</p></div>';
    } else {
      tl.innerHTML = rec.map(r => {
        const s = DB.findStudent(r.studentId);
        const dotCls = r.status === 'on-time' ? 'green' : 'orange';
        return `<div class="timeline-item">
          <span class="dot ${dotCls}"></span>
          <div>
            <strong>${s ? s.name : 'Unknown'}</strong><br>
            <small>${r.date} ${r.time} &bull; ${r.status}</small>
          </div>
        </div>`;
      }).join('');
    }

    // Weekly bar chart
    const chart = document.getElementById('week-chart');
    const lbls = document.getElementById('week-labels');
    chart.innerHTML = '';
    lbls.innerHTML = '';
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().split('T')[0];
      const count = DB.attendance.filter(r => r.date === ds).length;
      const h = total ? Math.max(4, Math.round((count / total) * 90)) : 4;

      const bar = document.createElement('div');
      bar.className = 'bar';
      bar.style.cssText = `height:${h}px; background:${i === 0 ? 'var(--primary)' : 'var(--border)'}`;
      bar.title = `${days[d.getDay()]}: ${count} records`;
      chart.appendChild(bar);

      const lbl = document.createElement('div');
      lbl.className = 'lbl';
      lbl.textContent = days[d.getDay()];
      lbls.appendChild(lbl);
    }
  }
};

// --- Scan UI ---
const Scan = {
  updateLog() {
    const log = document.getElementById('scan-log');
    const rec = DB.getTodayRecords().slice().reverse();
    document.getElementById('scan-count-badge').textContent = rec.length;
    if (!rec.length) {
      log.innerHTML = '<div class="empty-state small"><p>No scans yet</p></div>';
      return;
    }
    log.innerHTML = rec.map(r => {
      const s = DB.findStudent(r.studentId);
      const badgeCls = r.status === 'on-time' ? 'badge-ontime' : 'badge-late';
      return `<div class="log-item">
        <span>${s ? s.name : 'Unknown'}</span>
        <span class="badge ${badgeCls}">${r.time}</span>
      </div>`;
    }).join('');
  },

  showResult(type, name, info, color) {
    const el = document.getElementById('detect-result-area');
    let border;
    if (type === 'unknown') border = 'var(--danger)';
    else if (type === 'present' || type === 'on-time') border = 'var(--success)';
    else border = 'var(--warning)';

    el.innerHTML = `
      <div class="detect-result" style="border-left: 4px solid ${border}">
        <div class="detect-avatar" style="background:${color ? color + '33' : '#ccc'}; color:${color || '#333'}">
          ${name.charAt(0).toUpperCase()}
        </div>
        <div class="detect-info">
          <div class="detect-name">${name}</div>
          <div class="detect-time">${info}</div>
        </div>
      </div>`;
  }
};

// --- Records UI ---
const Records = {
  render() {
    const date = document.getElementById('filter-date').value;
    const cls = document.getElementById('filter-class').value;
    const status = document.getElementById('filter-status').value;
    const data = DB.getRecords({ date, className: cls, status });
    const tbody = document.getElementById('records-tbody');
    const empty = document.getElementById('records-empty');

    if (!data.length) {
      tbody.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';

    tbody.innerHTML = data.map(r => {
      const s = DB.findStudent(r.studentId);
      const badgeCls = r.status === 'on-time' ? 'badge-ontime' :
                       r.status === 'late' ? 'badge-late' : 'badge-absent';
      const initial = s ? s.name.charAt(0).toUpperCase() : '?';
      const avatarBg = s ? s.color : '#ccc';
      return `<tr>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <div class="user-avatar" style="width:32px;height:32px;font-size:13px;background:${avatarBg}">${initial}</div>
            ${s ? s.name : '<em>Unknown</em>'}
          </div>
        </td>
        <td>${r.date}</td>
        <td>${r.time}</td>
        <td>${r.class || '—'}</td>
        <td><span class="badge ${badgeCls}">${r.status}</span></td>
        <td>
          <button class="btn btn-outline btn-sm" onclick="Records.edit('${r.id}')">Edit</button>
          <button class="btn btn-sm" style="background:#fee2e2;color:#991b1b;border:none;margin-left:4px"
            onclick="if(confirm('Delete this record?')){DB.deleteRecord('${r.id}');Records.render();Dashboard.render();notify('Record deleted','success');}">Del</button>
        </td>
      </tr>`;
    }).join('');
  },

  apply() { this.render(); },

  edit(id) {
    const r = DB.attendance.find(r => String(r.id) === String(id));
    if (!r) return;
    document.getElementById('edit-record-id').value = id;
    document.getElementById('edit-status').value = r.status;
    document.getElementById('edit-note').value = r.note || '';
    openModal('editRecord');
  },

  saveEdit() {
    const id = document.getElementById('edit-record-id').value;
    const status = document.getElementById('edit-status').value;
    const note = document.getElementById('edit-note').value.trim();
    const ok = DB.updateRecord(id, { status, note });
    closeModal('editRecord');
    this.render();
    Dashboard.render();
    notify(ok ? 'Record updated' : 'Record not found', ok ? 'success' : 'error');
  }
};

// --- Students UI ---
const Students = {
  render() {
    const search = document.getElementById('student-search').value.toLowerCase();
    const cls = document.getElementById('student-class-filter').value;

    const list = DB.students.filter(s =>
      (!search || s.name.toLowerCase().includes(search) || s.id.toLowerCase().includes(search)) &&
      (!cls || s.class === cls)
    );

    const grid = document.getElementById('student-cards');
    const empty = document.getElementById('students-empty');

    if (!list.length) {
      grid.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';

    grid.innerHTML = list.map(s => {
      const today = DB.isMarkedToday(s.id);
      const status = today ? today.status : 'absent';
      const badgeCls = status === 'on-time' ? 'badge-ontime' : status === 'late' ? 'badge-late' : 'badge-absent';
      // Attendance rate
      const allRec = DB.attendance.filter(r => r.studentId === s.id);
      const days = [...new Set(DB.attendance.map(r => r.date))];
      const rate = days.length ? Math.round(allRec.length / days.length * 100) : 0;

      return `<div class="student-card" style="border-top: 3px solid ${s.color}">
        <div style="display:flex;gap:10px;align-items:center;margin-bottom:10px">
          <div class="user-avatar" style="background:${s.color}">${s.name.charAt(0).toUpperCase()}</div>
          <div>
            <div style="font-weight:600">${s.name}</div>
            <div style="font-size:12px;color:var(--text-muted)">${s.id}</div>
          </div>
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">
          📚 ${s.class || 'No Class'} &nbsp;|&nbsp; 📈 ${rate}% attendance
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="badge ${badgeCls}">${status}</span>
          <button class="btn btn-outline btn-sm"
            onclick="if(confirm('Delete ${s.name.replace(/'/g, "\\'")}?')){DB.removeStudent('${s.id}');Students.render();populateClasses();notify('Student removed','success');}">
            Delete
          </button>
        </div>
      </div>`;
    }).join('');
  },

  save() {
    const name = document.getElementById('reg-name').value.trim();
    const id = document.getElementById('reg-id').value.trim();
    const cls = document.getElementById('reg-class').value.trim();

    if (!name || !id) { notify('Name and ID are required', 'error'); return; }
    if (DB.findStudent(id)) { notify('Student ID already exists', 'error'); return; }

    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];
    const descriptor = RegCam.photos.length > 0 && RegCam.photos[0].descriptor
      ? RegCam.photos[0].descriptor
      : null;

    DB.addStudent({
      id, name,
      class: cls,
      color: colors[DB.students.length % colors.length],
      descriptor
    });

    closeModal('addStudent');
    Students.render();
    populateClasses();
    notify(`${name} registered!`, 'success');
  }
};

// --- Reports UI ---
const Reports = {
  render() {
    const all = DB.attendance;
    const days = [...new Set(all.map(r => r.date))];
    const students = DB.students;

    document.getElementById('rpt-sessions').textContent = days.length;

    // Average attendance rate
    const totalPresent = all.filter(r => r.status === 'on-time' || r.status === 'late').length;
    const avgRate = (students.length && days.length)
      ? Math.round(totalPresent / (students.length * days.length) * 100)
      : 0;
    document.getElementById('rpt-avg').textContent = avgRate + '%';

    // Perfect attendance: present every recorded day
    let perfect = 0;
    let chronic = 0; // < 75% attendance
    students.forEach(s => {
      const att = all.filter(r => r.studentId === s.id);
      const rate = days.length ? att.length / days.length : 0;
      if (rate >= 1) perfect++;
      if (rate < 0.75) chronic++;
    });
    document.getElementById('rpt-perfect').textContent = perfect;
    document.getElementById('rpt-chronic').textContent = chronic;

    document.getElementById('report-tbody').innerHTML = students.map(s => {
      const att = all.filter(r => r.studentId === s.id);
      const present = att.filter(r => r.status === 'on-time').length;
      const late = att.filter(r => r.status === 'late').length;
      const absent = Math.max(0, days.length - present - late);
      const rate = days.length ? Math.round((present + late) / days.length * 100) : 0;
      const rateColor = rate >= 90 ? 'var(--success)' : rate >= 75 ? 'var(--warning)' : 'var(--danger)';

      return `<tr>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <div class="user-avatar" style="width:28px;height:28px;font-size:12px;background:${s.color}">${s.name.charAt(0)}</div>
            ${s.name}
          </div>
        </td>
        <td style="color:var(--success);font-weight:500">${present}</td>
        <td style="color:var(--warning);font-weight:500">${late}</td>
        <td style="color:var(--danger);font-weight:500">${absent}</td>
        <td><strong style="color:${rateColor}">${rate}%</strong></td>
      </tr>`;
    }).join('');
  }
};