// 🤖 Bắt Chước Tư Thế
// 1 người: 3 dáng khởi động dễ → 5 dáng KHÓ (kết hợp tay + chân, giữ thăng bằng lâu hơn).
// 2 người: TẠO DÁNG ĐÔI — hai bạn phối hợp (đập tay trên cao, nắm tay dang rộng, bạn lên mình xuống…).
import { outlineText, panel, bar } from '../fx.js';
import { LM, angleAt, dist } from '../pose.js';

// ---------- Hình người que mẫu (hộp 100x130, l = bên trái màn hình) ----------
const BASE = { head: [50, 14], lS: [38, 32], rS: [62, 32], lE: [34, 50], rE: [66, 50], lW: [32, 66], rW: [68, 66],
  lH: [43, 70], rH: [57, 70], lK: [42, 96], rK: [58, 96], lA: [42, 122], rA: [58, 122] };
const ARMS = {
  down: {},
  up: { lE: [36, 16], lW: [37, 0], rE: [64, 16], rW: [63, 0] },
  T: { lE: [22, 32], lW: [6, 32], rE: [78, 32], rW: [94, 32] },
  Y: { lE: [26, 18], lW: [14, 4], rE: [74, 18], rW: [86, 4] },
  head: { lE: [28, 22], lW: [42, 8], rE: [72, 22], rW: [58, 8] },
  super: { rE: [66, 16], rW: [68, 0], lE: [28, 54], lW: [40, 68] },
  robot: { lE: [20, 32], lW: [20, 12], rE: [80, 32], rW: [80, 12] },
  knees: { lE: [36, 62], lW: [42, 92], rE: [64, 62], rW: [58, 92] },
  cross: { rE: [56, 62], rW: [45, 82] },                 // tay phải chạm gối trái (đang co)
  innerHigh: { rE: [74, 16], rW: [90, 2] },              // tay phía trong giơ cao (đập tay)
  hold: { lE: [22, 32], lW: [6, 32], rE: [80, 36], rW: [98, 40] }, // nắm tay bạn + dang tay ngoài
  rainbow: { lE: [44, 14], lW: [58, 0], rE: [72, 16], rW: [88, 4] },
};
const LEGS = {
  stand: {},
  one: { rK: [62, 84], rA: [68, 100] },
  wide: { lK: [34, 96], lA: [24, 122], rK: [66, 96], rA: [76, 122] },
  cross: { lK: [46, 82], lA: [40, 100] },
};
function fig(arms = 'down', legs = 'stand') {
  const f = {};
  for (const [k, v] of Object.entries(BASE)) f[k] = [...v];
  Object.assign(f, ARMS[arms]);
  if (legs === 'squat') {
    for (const k of ['head', 'lS', 'rS', 'lE', 'rE', 'lW', 'rW']) f[k] = [f[k][0], f[k][1] + 22];
    Object.assign(f, { lH: [42, 92], rH: [58, 92], lK: [28, 100], rK: [72, 100], lA: [38, 122], rA: [62, 122] });
  } else Object.assign(f, LEGS[legs]);
  if (arms === 'knees') { for (const k of ['head', 'lS', 'rS']) f[k] = [f[k][0], f[k][1] + 18]; }
  return f;
}
/** Lật gương hình mẫu (cho bạn đứng bên phải). */
function mirror(f) {
  const out = {};
  for (const [k, v] of Object.entries(f)) {
    const k2 = k[0] === 'l' ? 'r' + k.slice(1) : k[0] === 'r' ? 'l' + k.slice(1) : k;
    out[k2] = [100 - v[0], v[1]];
  }
  return out;
}

// ---------- Kiểm tra tư thế (pl = { pose, body }) ----------
const above = (a, b, m) => a.y < b.y - m;
const ctx = pl => ({ P: i => pl.pose.p(i), s: pl.pose.scale, pose: pl.pose, body: pl.body });
const side = (P, s, w, sh, d, k) => (P(w).x - P(sh).x) * d > k * s;
const ARM = {
  down: () => true,
  up: pl => { const { P, s } = ctx(pl); return above(P(LM.L_WR), P(LM.NOSE), 0.2 * s) && above(P(LM.R_WR), P(LM.NOSE), 0.2 * s); },
  T: pl => { const { P, s } = ctx(pl); return [[LM.L_WR, LM.L_SH, -1], [LM.R_WR, LM.R_SH, 1]].every(([w, sh, d]) => Math.abs(P(w).y - P(sh).y) < 0.4 * s && side(P, s, w, sh, d, 0.6)); },
  Y: pl => { const { P, s } = ctx(pl); return [[LM.L_WR, LM.L_SH, -1], [LM.R_WR, LM.R_SH, 1]].every(([w, sh, d]) => above(P(w), P(sh), 0.45 * s) && side(P, s, w, sh, d, 0.25)); },
  head: pl => { const { P, s } = ctx(pl); return [LM.L_WR, LM.R_WR].every(w => dist(P(w), P(LM.NOSE)) < 0.75 * s && P(w).y < P(LM.L_SH).y); },
  super: pl => { const { P, s } = ctx(pl); const up = w => above(P(w), P(LM.NOSE), 0.2 * s), dn = w => P(w).y > P(LM.L_SH).y + 0.2 * s;
    return (up(LM.L_WR) && dn(LM.R_WR)) || (up(LM.R_WR) && dn(LM.L_WR)); },
  // "cột gôn": khuỷu ngang vai, cẳng tay dựng thẳng lên
  robot: pl => { const { P, s } = ctx(pl); return [[LM.L_EL, LM.L_WR, LM.L_SH, -1], [LM.R_EL, LM.R_WR, LM.R_SH, 1]].every(([e, w, sh, d]) =>
    Math.abs(P(e).y - P(sh).y) < 0.35 * s && side(P, s, e, sh, d, 0.35) && above(P(w), P(e), 0.3 * s) && Math.abs(P(w).x - P(e).x) < 0.35 * s); },
  knees: pl => { const { P, s } = ctx(pl); return dist(P(LM.L_WR), P(LM.L_KN)) < 0.55 * s && dist(P(LM.R_WR), P(LM.R_KN)) < 0.55 * s; },
};
const LEG = {
  stand: () => true,
  one: pl => pl.body.footDiff > 0.35,
  squat: pl => { const { P } = ctx(pl); return pl.body.duck > 0.4 || (angleAt(P(LM.L_HIP), P(LM.L_KN), P(LM.L_AN)) + angleAt(P(LM.R_HIP), P(LM.R_KN), P(LM.R_AN))) / 2 < 130; },
  wide: pl => { const { P, pose } = ctx(pl);
    return pose.anklesVisible() ? Math.abs(P(LM.L_AN).x - P(LM.R_AN).x) > 1.5 * pose.shoulderWidth : Math.abs(P(LM.L_KN).x - P(LM.R_KN).x) > 1.1 * pose.shoulderWidth; },
};
// Chạm gối chéo: co một gối lên và chạm bằng tay bên kia
const crossTouch = pl => {
  const { P, s } = ctx(pl);
  const kneeUp = (k, o) => P(k).y < P(o).y - 0.3 * s;
  return (kneeUp(LM.L_KN, LM.R_KN) && dist(P(LM.R_WR), P(LM.L_KN)) < 0.6 * s) || (kneeUp(LM.R_KN, LM.L_KN) && dist(P(LM.L_WR), P(LM.R_KN)) < 0.6 * s);
};
const combo = (a, l) => pl => ARM[a](pl) && LEG[l](pl);

const EASY = [
  { name: 'Giơ hai tay lên trời', icon: '🙌', fig: fig('up'), check: combo('up', 'stand') },
  { name: 'Dang tay chữ T', icon: '✈️', fig: fig('T'), check: combo('T', 'stand') },
  { name: 'Chữ Y vui vẻ', icon: '🙆', fig: fig('Y'), check: combo('Y', 'stand') },
  { name: 'Hai tay ôm đầu', icon: '🙉', fig: fig('head'), check: combo('head', 'stand') },
  { name: 'Siêu nhân bay', icon: '🦸', fig: fig('super'), check: combo('super', 'stand') },
  { name: 'Ngồi xổm như ếch', icon: '🐸', fig: fig('knees', 'squat'), check: LEG.squat },
];
const HARD = [
  { name: 'Máy bay một chân', icon: '✈️🦩', fig: fig('T', 'one'), check: combo('T', 'one') },
  { name: 'Ếch giơ tay', icon: '🐸🙌', fig: fig('up', 'squat'), check: combo('up', 'squat') },
  { name: 'Chạm gối chéo', icon: '🤞', fig: fig('cross', 'cross'), check: crossTouch },
  { name: 'Ngôi sao một chân', icon: '⭐🦩', fig: fig('Y', 'one'), check: combo('Y', 'one') },
  { name: 'Người máy dạng chân', icon: '🤖', fig: fig('robot', 'wide'), check: combo('robot', 'wide') },
  { name: 'Ôm đầu đứng một chân', icon: '🙉🦩', fig: fig('head', 'one'), check: combo('head', 'one') },
  { name: 'Siêu nhân ngồi xổm', icon: '🦸🐸', fig: fig('super', 'squat'), check: combo('super', 'squat') },
  { name: 'Ngôi sao dạng chân', icon: '⭐', fig: fig('Y', 'wide'), check: combo('Y', 'wide') },
  { name: 'Cúi chạm hai gối', icon: '🙇', fig: fig('knees', 'wide'), check: combo('knees', 'stand') },
];

// ---------- Tạo dáng đôi (A = bạn bên trái, B = bạn bên phải) ----------
const innerHand = (pl, i) => pl.pose.p(i === 0 ? LM.R_WR : LM.L_WR); // tay phía giữa màn hình
const avgS = (A, B) => (A.pose.scale + B.pose.scale) / 2;
const PAIRS = [
  { name: 'Đập tay trên cao', icon: '🙌', figs: [fig('innerHigh'), mirror(fig('innerHigh'))],
    check: (A, B) => dist(innerHand(A, 0), innerHand(B, 1)) < 0.8 * avgS(A, B)
      && innerHand(A, 0).y < A.pose.p(LM.NOSE).y && innerHand(B, 1).y < B.pose.p(LM.NOSE).y },
  { name: 'Nắm tay dang rộng', icon: '🤝', figs: [fig('hold'), mirror(fig('hold'))],
    check: (A, B) => dist(innerHand(A, 0), innerHand(B, 1)) < 0.8 * avgS(A, B)
      && A.pose.p(LM.L_WR).x < A.pose.p(LM.L_SH).x - 0.5 * A.pose.scale && B.pose.p(LM.R_WR).x > B.pose.p(LM.R_SH).x + 0.5 * B.pose.scale },
  { name: 'Hai chú hạc', icon: '🦩🦩', figs: [fig('T', 'one'), mirror(fig('T', 'one'))], check: (A, B) => LEG.one(A) && LEG.one(B) },
  { name: 'Cùng ngồi xổm', icon: '🐸🐸', figs: [fig('knees', 'squat'), fig('knees', 'squat')], check: (A, B) => LEG.squat(A) && LEG.squat(B) },
  { name: 'Bạn lên – mình xuống', icon: '⬆️⬇️', figs: [fig('up'), fig('knees', 'squat')],
    check: (A, B) => (ARM.up(A) && LEG.squat(B)) || (ARM.up(B) && LEG.squat(A)) },
  { name: 'Ngôi sao đôi', icon: '⭐⭐', figs: [fig('Y', 'wide'), fig('Y', 'wide')], check: (A, B) => combo('Y', 'wide')(A) && combo('Y', 'wide')(B) },
  { name: 'Cầu vồng', icon: '🌈', figs: [fig('rainbow'), mirror(fig('rainbow'))],
    check: (A, B) => ARM.up(A) && ARM.up(B) && A.pose.p(LM.L_WR).x > A.pose.p(LM.NOSE).x - 0.1 * A.pose.scale
      && B.pose.p(LM.R_WR).x < B.pose.p(LM.NOSE).x + 0.1 * B.pose.scale },
  { name: 'Gương soi: người máy', icon: '🤖🤖', figs: [fig('robot'), fig('robot')], check: (A, B) => ARM.robot(A) && ARM.robot(B) },
  { name: 'Máy bay đôi', icon: '✈️✈️', figs: [fig('T', 'one'), mirror(fig('T', 'one'))], check: (A, B) => combo('T', 'one')(A) && combo('T', 'one')(B) },
];

const shuffle = a => [...a].sort(() => Math.random() - 0.5);

export default {
  id: 'copypose', title: 'Bắt Chước Tư Thế', icon: '🤖', color: '#7209b7',
  sub: 'Càng chơi càng khó!', sub2: 'Tạo dáng đôi',
  howTo: ['3 dáng khởi động, sau đó là 5 dáng KHÓ 🔥', 'Dáng khó: kết hợp tay + chân, giữ thăng bằng 1,5 giây', 'Càng nhanh càng nhiều điểm!'],
  howTo2: ['Hai bạn cùng phối hợp tạo dáng đôi 👫', 'Đập tay trên cao, nắm tay, bạn lên mình xuống…', 'Cả hai đúng dáng và giữ yên thì cả đội ghi điểm!'],
  voice: 'Hãy bắt chước tư thế trong hình nhé! Càng về sau càng khó đấy!',
  voice2: 'Hai bạn cùng phối hợp tạo dáng đôi nhé!',
  needsLegs: true, players: [1, 2],
  create: n => new CopyPose(n),
};

class CopyPose {
  constructor(n) {
    this.n = n; this.coop = true;
    this.list = n === 2 ? shuffle(PAIRS).slice(0, 7).map(p => ({ ...p, hard: true }))
      : [...shuffle(EASY).slice(0, 3), ...shuffle(HARD).slice(0, 5).map(p => ({ ...p, hard: true }))];
    this.i = 0; this.score = 0; this.done = false; this.passed = 0; this.hold = 0;
    this.match = false; this.pause = 0; this.announced = -1; this.resetTimer();
  }
  get cur() { return this.list[this.i]; }
  get holdNeed() { return this.cur?.hard ? 1.5 : 1.0; }
  resetTimer() { this.left = this.cur?.hard ? 12 : 9; this.hold = 0; }
  hud() { return { score: this.score, time: this.left, label: `${this.cur?.hard && this.n === 1 ? '🔥 ' : ''}Dáng ${Math.min(this.i + 1, this.list.length)}/${this.list.length}` }; }
  stars() { const k = this.passed / this.list.length; return k >= 0.85 ? 3 : k >= 0.6 ? 2 : k >= 0.25 ? 1 : 0; }
  resultNote() { return `Làm đúng ${this.passed}/${this.list.length} dáng`; }

  next() {
    this.i++; this.pause = 0.9;
    if (this.i >= this.list.length) this.done = true; else this.resetTimer();
  }

  update(dt, c) {
    if (this.pause > 0) { this.pause -= dt; return; }
    const cur = this.cur;
    if (this.announced !== this.i) {
      this.announced = this.i; c.sfx.tick();
      c.say((this.n === 1 && this.i === 3 ? 'Bây giờ là dáng khó! ' : '') + cur.name);
      if (this.n === 1 && this.i === 3) c.fx.text('🔥 DÁNG KHÓ! 🔥', c.W / 2, c.H * 0.45, '#ff6b6b', 64, 1.6);
    }
    this.left -= dt;
    const [A, B] = c.players;
    this.match = this.n === 2 ? A.pose.ok && B?.pose.ok && !!cur.check(A, B) : A.pose.ok && !!cur.check(A);
    this.hold = this.match ? this.hold + dt : Math.max(0, this.hold - dt * 1.5);
    if (this.hold >= this.holdNeed) {
      const pts = (cur.hard ? 200 : 100) + Math.round(this.left * 15);
      this.score += pts; this.passed++;
      c.sfx.good(); c.fx.good(); c.fx.confetti(c.W, 40);
      c.fx.text(`${this.n === 2 ? 'Đồng đội tuyệt vời!' : 'Chuẩn rồi!'} +${pts}`, c.W / 2, c.H * 0.4, '#ffd166', 52, 1.2);
      this.next();
    } else if (this.left <= 0) {
      c.sfx.buzz(); c.fx.text('Hết giờ! Dáng tiếp theo…', c.W / 2, c.H * 0.4, '#fff', 44, 1.2);
      this.next();
    }
  }

  draw(g, c) {
    const cur = this.cur; if (!cur) return;
    const { W, H } = c;
    const fs = Math.min(50, W * 0.04);
    if (this.n === 2) {
      // Hai hình mẫu ở giữa phía trên
      const bw = Math.min(W * 0.14, H * 0.22), bh = bw * 1.45, gap = 16, x0 = W / 2 - bw - gap / 2, by = c.top + fs * 1.3;
      outlineText(g, cur.icon + ' ' + cur.name, W / 2, c.top + fs * 0.55, fs, '#fff');
      cur.figs.forEach((f, i) => {
        const bx = x0 + i * (bw + gap);
        panel(g, bx, by, bw, bh, 18, this.match ? 'rgba(6,214,160,0.75)' : 'rgba(30,20,70,0.7)');
        drawFigure(g, f, bx + bw * 0.12, by + bw * 0.1, bw * 0.76 / 100, this.match ? '#fff' : c.players[i]?.color || '#ffd166');
      });
      bar(g, x0, by + bh + 12, bw * 2 + gap, 20, this.hold / this.holdNeed, '#06d6a0');
      return;
    }
    const bw = Math.min(W * 0.24, H * 0.36), bh = bw * 1.45, bx = W - bw - W * 0.03, by = c.top + 8;
    panel(g, bx, by, bw, bh, 22, this.match ? 'rgba(6,214,160,0.75)' : cur.hard ? 'rgba(120,20,40,0.72)' : 'rgba(30,20,70,0.7)');
    drawFigure(g, cur.fig, bx + bw * 0.12, by + bw * 0.12, bw * 0.76 / 100, this.match ? '#fff' : '#ffd166');
    outlineText(g, cur.icon + ' ' + cur.name, (W - bw - W * 0.03) / 2, c.top + fs * 0.6, fs, cur.hard ? '#ff9f9f' : '#fff');
    bar(g, bx, by + bh + 14, bw, 22, this.hold / this.holdNeed, '#06d6a0');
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
