/**
 * camera.js - Simple & Clean Simulation Mode (Final Fix)
 */

let videoStream = null;
let animFrameId = null;

const Camera = {

  loadModels() {
    const status = document.getElementById('model-status');
    const overlay = document.getElementById('cam-overlay');
    const startBtn = document.getElementById('btn-start');

    if (status) status.textContent = 'Simulation Mode Ready';
    
    setTimeout(() => {
      if (overlay) overlay.classList.add('hidden');
      if (startBtn) startBtn.disabled = false;
    }, 500);
  },

  async start() {
    const startBtn = document.getElementById('btn-start');
    startBtn.disabled = true;
    startBtn.textContent = '⏳ Starting...';

    try {
      // Try real camera first
      videoStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: 1280, height: 720 } 
      }).catch(() => null);

      const video = document.getElementById('video');
      if (videoStream && video) {
        video.srcObject = videoStream;
        await video.play().catch(() => {});
      }

      this.setUI(true);
      this.runSimulation();   // Always use simulation for now

      notify("Simulation Mode Active - Click 'Capture & Mark' to test", "success");

    } catch (e) {
      this.setUI(true);
      this.runSimulation();
      notify("Demo Mode Started", "info");
    }
  },

  stop() {
    if (animFrameId) cancelAnimationFrame(animFrameId);
    if (videoStream) {
      videoStream.getTracks().forEach(track => track.stop());
      videoStream = null;
    }
    const video = document.getElementById('video');
    if (video) video.srcObject = null;

    const canvas = document.getElementById('canvas');
    if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);

    this.setUI(false);
  },

  runSimulation() {
    const canvas = document.getElementById('canvas');
    let t = 0;

    const draw = () => {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const w = canvas.width || 820;
      const h = canvas.height || 480;

      // Animated scanning box
      const boxW = Math.floor(w * 0.5);
      const boxH = Math.floor(h * 0.68);
      const x = (w - boxW) / 2 + Math.sin(t * 0.02) * 30;
      const y = (h - boxH) / 2;

      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 5;
      ctx.setLineDash([20, 10]);
      ctx.strokeRect(x, y, boxW, boxH);
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(34, 211, 238, 0.15)';
      ctx.fillRect(x, y, boxW, boxH);

      // Text
      ctx.fillStyle = '#67e8f9';
      ctx.font = 'bold 22px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SIMULATION MODE', w / 2, 60);

      ctx.font = '15px monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('Click Capture & Mark to record attendance', w / 2, 95);

      document.getElementById('detect-count-badge').textContent = 'Sim Mode';

      t++;
      animFrameId = requestAnimationFrame(draw);
    };

    canvas.width = 820;
    canvas.height = 480;
    draw();
  },

  capture() {
    const btn = document.getElementById('btn-capture');
    btn.disabled = true;
    btn.textContent = '⏳ Marking...';

    setTimeout(() => {
      if (!DB.students || DB.students.length === 0) {
        notify("No students found. Please add students first.", "warning");
      } else {
        const student = DB.students[Math.floor(Math.random() * DB.students.length)];

        const timeStr = new Date().toTimeString().slice(0, 5);

        DB.addRecord({
          id: Date.now(),
          studentId: student.id,
          date: new Date().toISOString().split('T')[0],
          time: timeStr,
          status: 'on-time',
          class: student.class || '',
          note: ''
        });

        Scan.showResult('on-time', student.name, `✅ On Time — ${timeStr}`, student.color || '#3b82f6');
        Scan.updateLog();
        Dashboard.render();

        notify(`${student.name} marked successfully`, 'success');
      }

      btn.disabled = false;
      btn.textContent = '📸 Capture & Mark';
    }, 600);
  },

  setUI(isLive) {
    const badge = document.getElementById('cam-status-badge');
    if (badge) {
      badge.textContent = isLive ? '● LIVE' : '● OFFLINE';
    }

    document.getElementById('btn-start').disabled = isLive;
    document.getElementById('btn-stop').disabled = !isLive;
    document.getElementById('btn-capture').disabled = !isLive;

    const scanLine = document.getElementById('scan-line');
    if (scanLine) scanLine.classList.toggle('active', isLive);
  }
};

// Boot
window.addEventListener('DOMContentLoaded', () => Camera.loadModels());