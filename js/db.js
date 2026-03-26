/**
 * db.js — Data Layer (localStorage persistence)
 */
const DB = {
  students: [],
  attendance: [],
  classes: ['CS301 - OOAD', 'CS302 - Algo', 'CS303 - Web', 'CS304 - AI'],

  load() {
    const s = localStorage.getItem('fa_students');
    const a = localStorage.getItem('fa_attendance');
    if (s) this.students = JSON.parse(s);
    if (a) this.attendance = JSON.parse(a);
    if (!this.students.length) this._seed();
    // Rebuild classes list from loaded student data
    this.students.forEach(st => {
      if (st.class && !this.classes.includes(st.class)) this.classes.push(st.class);
    });
  },

  save() {
    localStorage.setItem('fa_students', JSON.stringify(this.students));
    localStorage.setItem('fa_attendance', JSON.stringify(this.attendance));
  },

  addStudent(obj) {
    this.students.push(obj);
    if (obj.class && !this.classes.includes(obj.class)) this.classes.push(obj.class);
    this.save();
  },

  findStudent(id) {
    return this.students.find(s => s.id === id) || null;
  },

  removeStudent(id) {
    this.students = this.students.filter(s => s.id !== id);
    // Also remove their attendance records
    this.attendance = this.attendance.filter(r => r.studentId !== id);
    this.save();
  },

  addRecord(obj) {
    this.attendance.push(obj);
    this.save();
  },

  updateRecord(id, changes) {
    // id stored as number but may come back as string from DOM attributes
    const idx = this.attendance.findIndex(r => String(r.id) === String(id));
    if (idx >= 0) {
      Object.assign(this.attendance[idx], changes);
      this.save();
      return true;
    }
    return false;
  },

  deleteRecord(id) {
    this.attendance = this.attendance.filter(r => String(r.id) !== String(id));
    this.save();
  },

  getTodayRecords() {
    const today = new Date().toISOString().split('T')[0];
    return this.attendance.filter(r => r.date === today);
  },

  isMarkedToday(studentId) {
    const today = new Date().toISOString().split('T')[0];
    return this.attendance.find(r => r.studentId === studentId && r.date === today) || null;
  },

  getRecords(filter = {}) {
    let res = [...this.attendance];
    if (filter.date) res = res.filter(r => r.date === filter.date);
    if (filter.className) res = res.filter(r => r.class === filter.className);
    if (filter.status) res = res.filter(r => r.status === filter.status);
    return res.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  },

  _seed() {
    const names = ['Alice Park', 'Bob Smith', 'Charlie Kim', 'Diana Lee', 'Evan Ray'];
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

    names.forEach((name, i) => {
      this.students.push({
        id: `STU-${String(i + 1).padStart(3, '0')}`,
        name,
        class: this.classes[i % this.classes.length],
        color: colors[i],
        descriptor: null
      });
    });

    // Seed past 5 days
    for (let d = 4; d >= 0; d--) {
      const date = new Date();
      date.setDate(date.getDate() - d);
      const ds = date.toISOString().split('T')[0];
      this.students.forEach(s => {
        if (Math.random() > 0.3) {
          this.attendance.push({
            id: Date.now() + Math.random() * 10000,
            studentId: s.id,
            date: ds,
            time: `08:${String(Math.floor(Math.random() * 59)).padStart(2, '0')}`,
            status: Math.random() > 0.2 ? 'on-time' : 'late',
            class: s.class
          });
        }
      });
    }
    this.save();
  },

  reset() {
    localStorage.removeItem('fa_students');
    localStorage.removeItem('fa_attendance');
    this.students = [];
    this.attendance = [];
    this.classes = ['CS301 - OOAD', 'CS302 - Algo', 'CS303 - Web', 'CS304 - AI'];
    this._seed();
  }
};