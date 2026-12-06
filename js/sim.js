// Chế độ thử không cần camera: một "người que" điều khiển bằng chuột + bàn phím.
// Chuột: tay phải đi theo con trỏ (vẩy nhanh để ném đĩa). Shift + chuột: tay trái.
// Phím: Space nhảy | ↓ ngồi xổm | Q/E co chân trái/phải | R chạy tại chỗ | M nhảy múa
//       1 tay buông, 2 giơ tay, 3 chữ T, 4 chữ Y, 5 ngôi sao, 6 tay chạm đầu, 7 siêu nhân

// Toạ độ chuẩn hoá theo màn hình đã lật gương (x tăng sang phải màn hình), khung 16:9.
const BASE = {
  0: [0.5, 0.2], 2: [0.49, 0.185], 5: [0.51, 0.185],
  11: [0.455, 0.3], 12: [0.545, 0.3], 13: [0.44, 0.42], 14: [0.56, 0.42],
  15: [0.435, 0.53], 16: [0.565, 0.53], 19: [0.433, 0.56], 20: [0.567, 0.56],
  23: [0.475, 0.54], 24: [0.525, 0.54], 25: [0.473, 0.7], 26: [0.527, 0.7],
  27: [0.472, 0.86], 28: [0.528, 0.86], 31: [0.465, 0.885], 32: [0.535, 0.885],
};
const ARMS = {
  up: { 13: [0.45, 0.2], 14: [0.55, 0.2], 15: [0.45, 0.1], 16: [0.55, 0.1] },
  T: { 13: [0.39, 0.3], 14: [0.61, 0.3], 15: [0.33, 0.3], 16: [0.67, 0.3] },
  Y: { 13: [0.41, 0.22], 14: [0.59, 0.22], 15: [0.37, 0.13], 16: [0.63, 0.13] },
  head: { 13: [0.42, 0.22], 14: [0.58, 0.22], 15: [0.475, 0.14], 16: [0.525, 0.14] },
  super: { 13: [0.43, 0.42], 14: [0.555, 0.2], 15: [0.465, 0.53], 16: [0.56, 0.08] },
};

export class Sim {
  constructor(canvas) {
    this.keys = new Set(); this.arms = 'down'; this.star = false;
    this.mouse = null; this.mouseT = -9; this.shift = false;
    this.jumpT = -9; this.runT = 0; this.running = false; this.dancing = false; this.t = 0;
    this.canvas = canvas; this.rect = null;
    this._kd = e => this.onKey(e, true); this._ku = e => this.onKey(e, false);
    this._mm = e => { this.mouse = { x: e.clientX, y: e.clientY }; this.mouseT = this.t; this.shift = e.shiftKey; };
    addEventListener('keydown', this._kd); addEventListener('keyup', this._ku); addEventListener('mousemove', this._mm);
  }
  destroy() { removeEventListener('keydown', this._kd); removeEventListener('keyup', this._ku); removeEventListener('mousemove', this._mm); }

  onKey(e, down) {
    const k = e.key.toLowerCase();
    if (down) {
      if (k === ' ') { if (this.t - this.jumpT > 0.5) this.jumpT = this.t; e.preventDefault(); }
      if (k === 'r') this.running = !this.running;
      if (k === 'm') this.dancing = !this.dancing;
      const map = { 1: 'down', 2: 'up', 3: 'T', 4: 'Y', 6: 'head', 7: 'super' };
      if (map[k]) { this.arms = map[k]; this.star = false; }
      if (k === '5') { this.arms = 'Y'; this.star = true; }
      this.keys.add(k);
    } else this.keys.delete(k);
    if (k === 'arrowdown') e.preventDefault();
  }

  /** Trả về 33 điểm chuẩn hoá theo khung video (chưa lật), như MediaPipe. */
  landmarks(t, rect) {
    this.t = t; this.rect = rect;
    const P = {};
    for (const [i, v] of Object.entries(BASE)) P[i] = [v[0], v[1]];
    if (ARMS[this.arms]) Object.entries(ARMS[this.arms]).forEach(([i, v]) => { P[i] = [v[0], v[1]]; });
    P[19] = [P[15][0], P[15][1] + 0.03]; P[20] = [P[16][0], P[16][1] + 0.03];

    if (this.star) {
      P[25] = [0.45, 0.7]; P[26] = [0.55, 0.7]; P[27] = [0.42, 0.86]; P[28] = [0.58, 0.86];
      P[31] = [0.41, 0.885]; P[32] = [0.59, 0.885];
    }
    const lift = (side, k) => { // side 0: chân trái (màn hình trái)
      const [kn, an, ft] = side ? [26, 28, 32] : [25, 27, 31];
      P[kn][1] -= 0.08 * k; P[an][1] -= 0.16 * k; P[ft][1] -= 0.16 * k;
    };
    if (this.keys.has('q')) lift(0, 1);
    if (this.keys.has('e')) lift(1, 1);
    if (this.running) { this.runT += 1 / 60; const s = Math.sin(this.runT * 16); lift(s > 0 ? 0 : 1, Math.abs(s)); }

    // ngồi xổm: thân dịch xuống, gối choãi ra
    if (this.keys.has('arrowdown') || this.keys.has('s')) {
      for (const i of [0, 2, 5, 11, 12, 13, 14, 15, 16, 19, 20]) P[i][1] += 0.14;
      for (const i of [23, 24]) P[i][1] += 0.14;
      P[25] = [0.44, 0.76]; P[26] = [0.56, 0.76];
    }
    // nhảy: toàn thân bay lên theo parabol
    const jt = t - this.jumpT;
    if (jt >= 0 && jt < 0.5) {
      const h = 4 * 0.12 * (jt / 0.5) * (1 - jt / 0.5);
      for (const i in P) P[i][1] -= h;
    }
    // nhảy múa
    if (this.dancing) {
      const w = Math.sin(t * 10) * 0.04, w2 = Math.cos(t * 7) * 0.05;
      for (const i of [13, 15, 19]) { P[i][0] += w; P[i][1] += w2; }
      for (const i of [14, 16, 20]) { P[i][0] -= w; P[i][1] -= w2; }
      for (const i in P) P[i][1] += Math.abs(Math.sin(t * 8)) * -0.02;
    }
    // chuột điều khiển tay
    if (this.mouse && rect && t - this.mouseT < 1.5) {
      const mx = (this.mouse.x - rect.x) / rect.w, my = (this.mouse.y - rect.y) / rect.h;
      const [sh, el, wr, ix] = this.shift ? [11, 13, 15, 19] : [12, 14, 16, 20];
      P[wr] = [mx, my]; P[ix] = [mx, my + 0.02];
      P[el] = [(P[sh][0] + mx) / 2 + (this.shift ? -0.02 : 0.02), (P[sh][1] + my) / 2 + 0.03];
    }

    const out = [];
    for (let i = 0; i < 33; i++) {
      const v = P[i] || P[0];
      out.push({ x: 1 - v[0] + (Math.random() - 0.5) * 0.001, y: v[1] + (Math.random() - 0.5) * 0.001, visibility: P[i] ? 0.99 : 0.3 });
    }
    return out;
  }
}
