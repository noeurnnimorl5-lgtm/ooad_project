/**
 * app.js — Application Bootstrap & Utilities
 */

const App = {
  init() {
    DB.load();
    populateClasses();

    // Set today's date as default filter
    document.getElementById('filter-date').value = new Date().toISOString().split('T')[0];

    // Sidebar navigation
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => showPage(btn.dataset.page));
    });

    // Quick-action buttons with data-page attribute (e.g. in dashboard)
    document.querySelectorAll('[data-page]').forEach(btn => {
      if (!btn.classList.contains('nav-item')) {
        btn.addEventListener('click', () => showPage(btn.dataset.page));
      }
    });

    // Time picker live preview
    const timeInputIds = ['ontime-hour', 'ontime-minute', 'ontime-ampm', 'late-hour', 'late-minute', 'late-ampm'];
    timeInputIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => this.updateTimePreview());
      if (el) el.addEventListener('input', () => this.updateTimePreview());
    });

    // Close modals on overlay click
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', e => {
        if (e.target === overlay) {
          const name = overlay.id.replace('modal-', '');
          closeModal(name);
        }
      });
    });

    // Keyboard: Escape closes modals
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.open').forEach(overlay => {
          const name = overlay.id.replace('modal-', '');
          closeModal(name);
        });
      }
    });

    Dashboard.render();
    this.updateTimePreview();
    this.startClock();
  },

  startClock() {
    const update = () => {
      const now = new Date();
      const clock = document.getElementById('live-clock');
      const label = document.getElementById('today-label');
      if (clock) clock.textContent = now.toLocaleTimeString('en-US', { hour12: false });
      if (label) label.textContent = now.toLocaleDateString('en-US', {
        weekday: 'long', month: 'short', day: 'numeric'
      });
    };
    update();
    setInterval(update, 1000);
  },

  // Convert 12-hour form inputs to HH:MM (24h) string
  getTime24(prefix) {
    const hEl = document.getElementById(`${prefix}-hour`);
    const mEl = document.getElementById(`${prefix}-minute`);
    const aEl = document.getElementById(`${prefix}-ampm`);
    if (!hEl || !mEl || !aEl) return '08:00';

    let h = parseInt(hEl.value) || 8;
    const m = String(parseInt(mEl.value) || 0).padStart(2, '0');
    const ampm = aEl.value;

    // Clamp hours to 1-12
    h = Math.min(12, Math.max(1, h));

    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;

    return `${String(h).padStart(2, '0')}:${m}`;
  },

  updateTimePreview() {
    const fmtPart = (prefix) => {
      const h = document.getElementById(`${prefix}-hour`).value || '?';
      const m = String(document.getElementById(`${prefix}-minute`).value || 0).padStart(2, '0');
      const a = document.getElementById(`${prefix}-ampm`).value;
      return `${h}:${m} ${a}`;
    };
    const preOntime = document.getElementById('preview-ontime');
    const preLate = document.getElementById('preview-late');
    if (preOntime) preOntime.textContent = fmtPart('ontime');
    if (preLate) preLate.textContent = fmtPart('late');
  },

  exportCSV() {
    const rows = [['Name', 'Student ID', 'Date', 'Time', 'Class', 'Status', 'Note']];
    DB.getRecords().forEach(r => {
      const s = DB.findStudent(r.studentId);
      rows.push([
        s ? `"${s.name}"` : 'Unknown',
        r.studentId,
        r.date,
        r.time,
        r.class || '',
        r.status,
        r.note || ''
      ]);
    });
    const csv = rows.map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('CSV exported successfully', 'success');
  }
};

// --- Registration Camera ---
const RegCam = {
  stream: null,
  photos: [],

  async toggle() {
    const video = document.getElementById('reg-video');
    const btn = document.getElementById('reg-cam-btn');
    const snapBtn = document.getElementById('reg-snap-btn');

    if (this.stream) {
      this.stop();
      btn.textContent = '📷 Start Cam';
      snapBtn.disabled = true;
    } else {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        video.srcObject = this.stream;
        await video.play();
        btn.textContent = '⏹ Stop Cam';
        snapBtn.disabled = false;
      } catch (e) {
        notify('Camera access denied', 'error');
      }
    }
  },

  async snap() {
    const video = document.getElementById('reg-video');
    if (!video || !video.videoWidth) {
      notify('Camera not ready', 'error');
      return;
    }

    // Use an offscreen canvas for capture
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

    let descriptor = null;
    if (modelsLoaded && typeof faceapi !== 'undefined') {
      try {
        const img = await faceapi.fetchImage(dataUrl);
        const det = await faceapi.detectSingleFace(img)
          .withFaceLandmarks()
          .withFaceDescriptor();
        if (det) {
          descriptor = Array.from(det.descriptor);
          notify('Face captured with descriptor ✓', 'success');
        } else {
          notify('No face detected in photo', 'warning');
        }
      } catch (e) {
        console.warn('Descriptor extraction failed:', e);
        notify('Photo saved (no face data)', 'warning');
      }
    } else {
      notify('Photo saved (simulation mode)', 'success');
    }

    this.photos.push({ dataUrl, descriptor });
    this._renderPreviews();
  },

  _renderPreviews() {
    const container = document.getElementById('reg-photos-preview');
    if (!container) return;
    container.innerHTML = this.photos.map((p, i) =>
      `<div style="position:relative;display:inline-block">
        <img src="${p.dataUrl}" title="${p.descriptor ? 'Has face data' : 'No face data'}">
        <button onclick="RegCam._removePhoto(${i})" style="position:absolute;top:-4px;right:-4px;width:16px;height:16px;border-radius:50%;background:#ef4444;color:#fff;border:none;font-size:10px;cursor:pointer;line-height:1;padding:0">×</button>
      </div>`
    ).join('');
  },

  _removePhoto(i) {
    this.photos.splice(i, 1);
    this._renderPreviews();
  },

  clear() {
    this.photos = [];
    const container = document.getElementById('reg-photos-preview');
    if (container) container.innerHTML = '';
  },

  stop() {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
      const video = document.getElementById('reg-video');
      if (video) video.srcObject = null;
    }
  }
};

// Boot application on DOM ready
document.addEventListener('DOMContentLoaded', () => App.init());