// 🎈 Bóng Bay Lung Linh — bóng hiện ra QUANH người chơi, ở chỗ phải VƯƠN TAY mới tới;
// bóng ⚽ sát đất thì phải ĐÁ CHÂN lên mới trúng. Tay/chân để yên không tự làm vỡ bóng.
import { emoji, outlineText } from '../fx.js';
import { LM, dist } from '../pose.js';

const COLORS = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff7eb6', '#ff924c'];
const DURATION = 60;
const ARM_MIN = 1.25, ARM_MAX = 1.9; // khoảng cách bóng tính từ giữa vai, theo chiều dài thân
const rnd = (a, b) => a + Math.random() * (b - a);

export default {
  id: 'balloon', title: 'Bóng Bay Lung Linh', icon: '🎈', color: '#ef476f',
  sub: 'Vươn tay, đá chân', sub2: 'Ai đập nhiều bóng hơn?',
  howTo: ['Bóng hiện quanh bạn — vươn tay thật xa để đập', '⚽ Bóng sát đất: co chân ĐÁ lên mới trúng', 'Bóng vàng ⭐ nhiều điểm • Tránh mây sấm ⛈️'],
  howTo2: ['Mỗi bạn đập bóng có viền màu của mình', '⚽ Bóng sát đất: co chân ĐÁ lên mới trúng', 'Ai được nhiều điểm hơn sẽ thắng!'],
  voice: 'Vươn tay thật xa để đập bóng bay. Bóng đá dưới đất thì co chân đá lên nhé!',
  voice2: 'Thi đập bóng bay! Mỗi bạn đập bóng có màu của mình nhé!',
  needsLegs: false, players: [1, 2],
  create: n => new Balloon(n),
};

class Balloon {
  constructor(n) {
    this.n = n; this.playerScores = Array(n).fill(0); this.time = DURATION; this.items = [];
    this.spawnT = Array(n).fill(0.3); this.done = false; this.combo = Array(n).fill(0);
  }
  get score() { return this.n === 1 ? this.playerScores[0] : Math.max(...this.playerScores); }
  hud() {
    return this.n === 1 ? { score: this.score, time: this.time }
      : { time: this.time, players: this.playerScores.map(score => ({ score })) };
  }
  stars() { return this.score >= 550 ? 3 : this.score >= 320 ? 2 : this.score >= 120 ? 1 : 0; }

  spawn(pl, idx, c, prog) {
    const pose = pl.pose, s = pose.scale, sm = pose.shoulderMid;
    const minX = this.n === 2 ? (idx ? c.W / 2 : 0) : 0, maxX = this.n === 2 ? (idx ? c.W : c.W / 2) : c.W;
    const roll = Math.random();
    const canKick = pose.anklesVisible() || pose.vis(LM.L_KN, 0.5);
    let type = roll < 0.1 ? 'gold' : roll < 0.22 && prog > 0.08 ? 'storm' : roll < 0.4 && canKick ? 'kick' : 'normal';
    let x, y, r = c.H * rnd(0.05, 0.075);
    for (let k = 0; k < 12; k++) {
      if (type === 'kick') {
        // bóng đá lơ lửng ngay phía trên một bàn chân: phải co/đá ĐÚNG chân đó lên mới chạm
        const side = Math.random() < 0.5 ? -1 : 1; // -1: chân bên trái màn hình
        x = pose.hipMid.x + side * s * rnd(0.2, 0.35);
        y = pose.groundY() - s * rnd(0.6, 0.8);
        r = c.H * 0.045;
      } else {
        // vòng cung phía trên và hai bên người chơi (tránh chỗ tay buông xuôi)
        const a = rnd(-Math.PI * 1.08, Math.PI * 0.08);
        const d = s * rnd(ARM_MIN, ARM_MAX + prog * 0.3);
        x = sm.x + Math.cos(a) * d; y = sm.y + Math.sin(a) * d;
      }
      const inside = x > minX + r && x < maxX - r && y > c.top + r && y < c.H - r;
      const free = this.items.every(b => dist(b, { x, y }) > b.r + r + 10);
      if (inside && free) break;
      if (k === 11) return;
    }
    const life = type === 'gold' ? 3 : type === 'kick' ? 4.5 : rnd(4, 5.5);
    this.items.push({ type, x, y, r, owner: idx, age: 0, life, ph: Math.random() * 6, color: COLORS[Math.floor(Math.random() * COLORS.length)] });
  }

  update(dt, c) {
    this.time -= dt;
    if (this.time <= 0) { this.time = 0; this.done = true; return; }
    const prog = 1 - this.time / DURATION;

    c.players.forEach((pl, i) => {
      if (!pl.pose.ok) return;
      this.spawnT[i] -= dt;
      const mine = this.items.filter(b => b.owner === i && !b.dead).length;
      if (this.spawnT[i] <= 0 && mine < 3 + Math.floor(prog * 2)) { this.spawn(pl, i, c, prog); this.spawnT[i] = rnd(0.6, 1.1) - prog * 0.3; }
    });

    for (const b of this.items) {
      b.age += dt;
      b.y += Math.sin(c.t * 2 + b.ph) * 12 * dt;
      if (b.age > b.life) { b.gone = (b.gone || 0) + dt; b.y -= c.H * 0.6 * dt; }
      if (b.dead || b.age < 0.4 || b.gone) continue; // vừa hiện ra chưa đập được
      const pl = c.players[b.owner]; if (!pl?.pose.ok) continue;
      const pose = pl.pose, reach = pose.scale * 0.13;
      let touch = false;
      if (b.type === 'kick') {
        // chỉ tính chân ĐANG CO lên (đá); chân trụ đứng yên không làm vỡ bóng
        const up = pl.body.raisedSide;
        const pts = up < 0 ? [LM.L_FT, LM.L_AN, LM.L_KN] : up > 0 ? [LM.R_FT, LM.R_AN, LM.R_KN] : [];
        touch = pts.some(i => pose.vis(i, 0.3) && dist(pose.p(i), b) < b.r + reach);
      } else touch = pose.hands().some(h => dist(h, b) < b.r + reach);
      if (touch) this.hit(b, c);
    }
    this.items = this.items.filter(b => !b.dead && b.y > -b.r * 3);
  }

  hit(b, c) {
    b.dead = true;
    const i = b.owner;
    if (b.type === 'storm') {
      this.playerScores[i] = Math.max(0, this.playerScores[i] - 15); this.combo[i] = 0;
      c.sfx.buzz(); c.fx.hurt(); c.fx.text('-15', b.x, b.y, '#ff6b6b', 44);
      return;
    }
    this.combo[i]++;
    const base = b.type === 'gold' ? 30 : b.type === 'kick' ? 20 : 10;
    const pts = base + Math.min(10, Math.floor(this.combo[i] / 5) * 2);
    this.playerScores[i] += pts;
    c.sfx.pop(); if (b.type !== 'normal') c.sfx.ding();
    c.fx.burst(b.x, b.y, b.type === 'gold' ? '#ffd700' : b.type === 'kick' ? '#fff' : b.color, 22);
    c.fx.text((b.type === 'kick' ? 'Sút! ' : '') + '+' + pts, b.x, b.y, b.type === 'gold' ? '#ffd700' : '#fff', 44);
    if (this.combo[i] % 10 === 0) c.fx.text(`Combo ${this.combo[i]}! 🔥`, this.n === 2 ? c.W * (i ? 0.75 : 0.25) : c.W / 2, c.H * 0.3, '#ffd166', 52, 1.3);
  }

  draw(g, c) {
    for (const b of this.items) {
      const grow = Math.min(1, b.age / 0.35), r = b.r * (0.4 + 0.6 * grow);
      const fade = b.gone ? Math.max(0, 1 - b.gone * 2) : 1;
      g.globalAlpha = fade * (b.age < 0.4 ? 0.6 : 1);
      if (this.n === 2 && b.type !== 'storm') {
        g.beginPath(); g.arc(b.x, b.y, r * 1.25, 0, Math.PI * 2);
        g.lineWidth = 6; g.strokeStyle = c.players[b.owner]?.color || '#fff'; g.stroke();
      }
      if (b.type === 'storm') emoji(g, '⛈️', b.x, b.y, r * 2.2);
      else if (b.type === 'kick') {
        emoji(g, '⚽', b.x, b.y, r * 2);
        emoji(g, '🦵', b.x, b.y + r * 1.5, r * 0.9);
      } else {
        g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(b.x, b.y + r * 1.15);
        g.quadraticCurveTo(b.x + Math.sin(c.t * 3 + b.ph) * 10, b.y + r * 1.8, b.x, b.y + r * 2.4); g.stroke();
        const col = b.type === 'gold' ? '#ffd700' : b.color;
        const grd = g.createRadialGradient(b.x - r * 0.35, b.y - r * 0.4, r * 0.1, b.x, b.y, r * 1.2);
        grd.addColorStop(0, '#fff'); grd.addColorStop(0.25, col); grd.addColorStop(1, col);
        g.fillStyle = grd;
        g.beginPath(); g.ellipse(b.x, b.y, r * 0.88, r * 1.05, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(b.x - 6, b.y + r * 1.12); g.lineTo(b.x + 6, b.y + r * 1.12); g.lineTo(b.x, b.y + r * 0.98); g.fill();
        if (b.type === 'gold') emoji(g, '⭐', b.x, b.y, r * 0.9);
      }
      // vòng đếm ngược: bóng sắp bay mất
      if (!b.gone && b.age > 0.4) {
        g.beginPath(); g.arc(b.x, b.y, r * 1.35, -Math.PI / 2, -Math.PI / 2 + (1 - b.age / b.life) * Math.PI * 2);
        g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.7)'; g.stroke();
      }
      g.globalAlpha = 1;
    }
    if (this.time < 10 && this.time > 0) outlineText(g, Math.ceil(this.time), c.W / 2, c.H * 0.5, 120, 'rgba(255,255,255,0.5)');
  }
}
