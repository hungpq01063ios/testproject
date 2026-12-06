// 🤖 Bắt Chước Tư Thế — nhìn hình mẫu và tạo dáng giống hệt, giữ yên một chút.
import { outlineText, panel, bar } from '../fx.js';
import { LM, angleAt } from '../pose.js';

const PER_POSE = 9, HOLD = 1.0, COUNT = 8;

// Hình người que mẫu (hộp 100x130). l = bên trái màn hình.
const BASE = { head: [50, 14], lS: [38, 32], rS: [62, 32], lE: [34, 50], rE: [66, 50], lW: [32, 66], rW: [68, 66],
  lH: [43, 70], rH: [57, 70], lK: [42, 96], rK: [58, 96], lA: [42, 122], rA: [58, 122] };
const fig = o => ({ ...BASE, ...o });

const above = (a, b, m) => a.y < b.y - m;

const POSES = [
  { name: 'Giơ hai tay lên trời', icon: '🙌', fig: fig({ lE: [36, 16], lW: [37, 0], rE: [64, 16], rW: [63, 0] }),
    check: (P, s) => above(P(LM.L_WR), P(LM.NOSE), 0.2 * s) && above(P(LM.R_WR), P(LM.NOSE), 0.2 * s) },
  { name: 'Dang tay chữ T', icon: '✈️', fig: fig({ lE: [22, 32], lW: [6, 32], rE: [78, 32], rW: [94, 32] }),
    check: (P, s) => [[LM.L_WR, LM.L_SH, -1], [LM.R_WR, LM.R_SH, 1]].every(([w, sh, d]) =>
      Math.abs(P(w).y - P(sh).y) < 0.4 * s && (P(w).x - P(sh).x) * d > 0.6 * s) },
  { name: 'Chữ Y vui vẻ', icon: '🙆', fig: fig({ lE: [26, 18], lW: [14, 4], rE: [74, 18], rW: [86, 4] }),
    check: (P, s) => [[LM.L_WR, LM.L_SH, -1], [LM.R_WR, LM.R_SH, 1]].every(([w, sh, d]) =>
      above(P(w), P(sh), 0.45 * s) && (P(w).x - P(sh).x) * d > 0.25 * s) },
  { name: 'Ngôi sao', icon: '⭐', fig: fig({ lE: [24, 22], lW: [10, 10], rE: [76, 22], rW: [90, 10], lK: [34, 96], lA: [24, 122], rK: [66, 96], rA: [76, 122] }),
    check: (P, s, pose) => [[LM.L_WR, LM.L_SH, -1], [LM.R_WR, LM.R_SH, 1]].every(([w, sh, d]) =>
      (P(w).x - P(sh).x) * d > 0.35 * s && P(w).y < P(LM.L_HIP).y - 0.3 * s)
      && Math.abs(P(LM.L_AN).x - P(LM.R_AN).x) > 1.5 * pose.shoulderWidth },
  { name: 'Hạc đứng một chân', icon: '🦩', fig: fig({ lE: [22, 34], lW: [8, 30], rE: [78, 34], rW: [92, 30], rK: [64, 86], rA: [56, 102] }),
    check: (P, s, pose, body) => body.footDiff > 0.35 },
  { name: 'Ngồi xổm như ếch', icon: '🐸', fig: fig({ head: [50, 40], lS: [38, 56], rS: [62, 56], lE: [36, 72], rE: [64, 72], lW: [44, 82], rW: [56, 82],
      lH: [42, 92], rH: [58, 92], lK: [28, 100], rK: [72, 100], lA: [38, 122], rA: [62, 122] }),
    check: (P, s, pose, body) => body.duck > 0.4 ||
      (angleAt(P(LM.L_HIP), P(LM.L_KN), P(LM.L_AN)) + angleAt(P(LM.R_HIP), P(LM.R_KN), P(LM.R_AN))) / 2 < 130 },
  { name: 'Siêu nhân bay', icon: '🦸', fig: fig({ rE: [66, 16], rW: [68, 0], lE: [28, 54], lW: [40, 68] }),
    check: (P, s) => {
      const up = w => above(P(w), P(LM.NOSE), 0.2 * s), down = w => P(w).y > P(LM.L_SH).y + 0.2 * s;
      return (up(LM.L_WR) && down(LM.R_WR)) || (up(LM.R_WR) && down(LM.L_WR));
    } },
  { name: 'Hai tay ôm đầu', icon: '🙉', fig: fig({ lE: [28, 22], lW: [42, 8], rE: [72, 22], rW: [58, 8] }),
    check: (P, s) => [LM.L_WR, LM.R_WR].every(w => Math.hypot(P(w).x - P(LM.NOSE).x, P(w).y - P(LM.NOSE).y) < 0.75 * s && P(w).y < P(LM.L_SH).y) },
];

export default {
  id: 'copypose', title: 'Bắt Chước Tư Thế', icon: '🤖', color: '#7209b7',
  sub: 'Tạo dáng giống hình mẫu',
  howTo: ['Nhìn hình mẫu ở góc màn hình', 'Tạo dáng giống hệt và giữ yên 1 giây', `Có ${COUNT} tư thế, càng nhanh càng nhiều điểm!`],
  voice: 'Hãy bắt chước tư thế trong hình nhé!',
  needsFullBody: true,
  create: () => new CopyPose(),
};

class CopyPose {
  constructor() {
    this.list = [...POSES].sort(() => Math.random() - 0.5).slice(0, COUNT);
    this.i = 0; this.left = PER_POSE; this.hold = 0; this.score = 0; this.done = false; this.passed = 0;
    this.match = false; this.pause = 0; this.announced = -1;
  }
  get cur() { return this.list[this.i]; }
  hud() { return { score: this.score, time: this.left, label: `Tư thế ${Math.min(this.i + 1, COUNT)}/${COUNT}` }; }
  stars() { return this.passed >= 7 ? 3 : this.passed >= 5 ? 2 : this.passed >= 2 ? 1 : 0; }

  next(c) {
    this.i++; this.left = PER_POSE; this.hold = 0; this.pause = 0.8;
    if (this.i >= this.list.length) this.done = true;
  }

  update(dt, c) {
    if (this.pause > 0) { this.pause -= dt; return; }
    if (this.announced !== this.i) { this.announced = this.i; c.say(this.cur.name); c.sfx.tick(); }
    this.left -= dt;
    const P = i => c.pose.p(i);
    this.match = c.pose.ok && !!this.cur.check(P, c.pose.scale, c.pose, c.body);
    this.hold = this.match ? this.hold + dt : Math.max(0, this.hold - dt * 1.5);
    if (this.hold >= HOLD) {
      const pts = 100 + Math.round(this.left * 15);
      this.score += pts; this.passed++;
      c.sfx.good(); c.fx.good(); c.fx.confetti(c.W, 40);
      c.fx.text(`Chuẩn rồi! +${pts}`, c.W / 2, c.H * 0.35, '#ffd166', 56, 1.2);
      this.next(c);
    } else if (this.left <= 0) {
      c.sfx.buzz(); c.fx.text('Hết giờ! Tư thế tiếp theo…', c.W / 2, c.H * 0.35, '#fff', 44, 1.2);
      this.next(c);
    }
  }

  draw(g, c) {
    const pose = this.cur; if (!pose) return;
    const { W, H } = c;
    const bw = Math.min(W * 0.24, H * 0.36), bh = bw * 1.45, bx = W - bw - W * 0.03, by = c.top + 8;
    panel(g, bx, by, bw, bh, 22, this.match ? 'rgba(6,214,160,0.75)' : 'rgba(30,20,70,0.7)');
    drawFigure(g, pose.fig, bx + bw * 0.12, by + bw * 0.12, bw * 0.76 / 100, this.match ? '#fff' : '#ffd166');
    const fs = Math.min(52, W * 0.042);
    outlineText(g, pose.icon + ' ' + pose.name, (W - bw - W * 0.03) / 2, c.top + fs * 0.6, fs, '#fff');
    bar(g, bx, by + bh + 14, bw, 22, this.hold / HOLD, '#06d6a0');
    outlineText(g, this.match ? 'Giữ yên nào…' : 'Làm theo hình nhé!', bx + bw / 2, by + bh + 58, Math.min(30, bw * 0.12), this.match ? '#06d6a0' : '#fff');
  }
}

function drawFigure(g, f, x, y, k, col) {
  const P = n => [x + f[n][0] * k, y + f[n][1] * k];
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col; g.lineWidth = 9 * k * 1.6;
  const line = (...ns) => { g.beginPath(); ns.forEach((n, i) => (i ? g.lineTo : g.moveTo).call(g, ...P(n))); g.stroke(); };
  line('lW', 'lE', 'lS', 'rS', 'rE', 'rW');
  const neck = [(f.lS[0] + f.rS[0]) / 2, (f.lS[1] + f.rS[1]) / 2], hip = [(f.lH[0] + f.rH[0]) / 2, (f.lH[1] + f.rH[1]) / 2];
  g.beginPath(); g.moveTo(x + neck[0] * k, y + neck[1] * k); g.lineTo(x + hip[0] * k, y + hip[1] * k); g.stroke();
  line('lA', 'lK', 'lH', 'rH', 'rK', 'rA');
  g.beginPath(); g.arc(...P('head'), 10 * k, 0, Math.PI * 2); g.fillStyle = col; g.fill();
  g.restore();
}
