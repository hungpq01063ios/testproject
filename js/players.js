// Quản lý người chơi: chọn đúng người trong khung hình khi có nhiều bạn nhỏ chen vào,
// và chia người chơi trái/phải ở chế độ 2 người.
import { Pose } from './pose.js';
import { BodyTracker } from './body.js';

export const PLAYER_STYLE = [
  { name: 'Bạn Xanh', color: '#4cc9f0', icon: '🔵' },
  { name: 'Bạn Cam', color: '#ff9f1c', icon: '🟠' },
];

/** Tóm tắt một người phát hiện được: tâm thân và kích thước (px màn hình). */
function summarize(raw, rect) {
  const sx = i => rect.x + (1 - raw[i].x) * rect.w, sy = i => rect.y + raw[i].y * rect.h;
  const shx = (sx(11) + sx(12)) / 2, shy = (sy(11) + sy(12)) / 2, hx = (sx(23) + sx(24)) / 2, hy = (sy(23) + sy(24)) / 2;
  return { raw, x: (shx + hx) / 2, y: (shy + hy) / 2, size: Math.hypot(shx - hx, shy - hy) };
}
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Players {
  constructor() {
    this.count = 1;
    this.list = PLAYER_STYLE.map((st, id) => ({ id, ...st, pose: new Pose(), body: new BodyTracker(), last: null, lastSeen: -9 }));
    this.others = 0; // số người khác trong khung hình (không phải người chơi)
  }
  get active() { return this.list.slice(0, this.count); }
  setCount(n) { this.count = n; for (const p of this.list) { p.last = null; p.lastSeen = -9; p.body.reset(); p.pose.ok = false; } }
  resetBodies() { for (const p of this.list) p.body.reset(); }

  /** dets: danh sách người (mỗi người 33 điểm chuẩn hoá) của khung hình mới. */
  update(dets, rect, dt, W, H, t) {
    const cands = dets.map(r => summarize(r, rect)).filter(c => c.size > 12);
    const pick = this.count === 1 ? this.pickOne(cands, W, t) : this.pickTwo(cands, W, t);
    this.others = Math.max(0, cands.length - pick.filter(Boolean).length);
    this.active.forEach((p, i) => {
      const c = pick[i];
      if (c) { p.last = { x: c.x, y: c.y, size: c.size }; p.lastSeen = t; }
      p.pose.update(c ? c.raw : null, rect, dt, W, H);
      p.body.update(p.pose, dt, t);
    });
  }
  clearEvents() { for (const p of this.list) p.body.events = []; }

  pickOne(cands, W, t) {
    const p = this.list[0];
    if (!cands.length) return [null];
    if (p.last && t - p.lastSeen < 2) {
      // Đang chơi: bám theo người gần vị trí cũ nhất, mặc kệ bạn khác nhảy vào
      const best = cands.reduce((a, c) => (d2(c, p.last) < d2(a, p.last) ? c : a));
      return [d2(best, p.last) < Math.max(p.last.size, 50) * 2 ? best : null];
    }
    // Chưa có người chơi: chọn người to nhất (gần camera) và gần giữa màn hình
    const score = c => c.size - Math.abs(c.x - W / 2) * 0.25;
    return [cands.reduce((a, c) => (score(c) > score(a) ? c : a))];
  }

  pickTwo(cands, W, t) {
    const pool = [...cands].sort((a, b) => b.size - a.size).slice(0, 2);
    const [A, B] = this.list;
    const recent = q => q.last && t - q.lastSeen < 1.5;
    if (pool.length === 2 && recent(A) && recent(B)) {
      // giữ danh tính theo vị trí cũ (bạn chạy sang phía bên kia vẫn đúng màu)
      const keep = d2(pool[0], A.last) + d2(pool[1], B.last), swap = d2(pool[1], A.last) + d2(pool[0], B.last);
      return keep <= swap ? [pool[0], pool[1]] : [pool[1], pool[0]];
    }
    if (pool.length === 2) return pool[0].x < pool[1].x ? [pool[0], pool[1]] : [pool[1], pool[0]];
    if (pool.length === 1) {
      const c = pool[0];
      const side = recent(A) && recent(B) ? (d2(c, A.last) < d2(c, B.last) ? 0 : 1)
        : recent(A) ? (d2(c, A.last) < A.last.size * 2 ? 0 : 1)
        : recent(B) ? (d2(c, B.last) < B.last.size * 2 ? 1 : 0) : (c.x < W / 2 ? 0 : 1);
      return side ? [null, c] : [c, null];
    }
    return [null, null];
  }
}
