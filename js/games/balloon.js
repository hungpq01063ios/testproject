// 🎈 Bóng Bay Lung Linh — chạm tay/chân để làm vỡ bóng bay.
import { emoji, outlineText } from '../fx.js';
import { dist } from '../pose.js';

const COLORS = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff7eb6', '#ff924c'];
const DURATION = 60;

export default {
  id: 'balloon', title: 'Bóng Bay Lung Linh', icon: '🎈', color: '#ef476f',
  sub: 'Vươn tay chạm bóng',
  howTo: ['Vươn tay, giơ chân chạm vào bóng bay để làm vỡ', 'Bóng vàng ⭐ được thêm thật nhiều điểm', 'Tránh đám mây sấm ⛈️ nhé!'],
  voice: 'Vươn tay chạm vỡ bóng bay nào! Nhớ tránh đám mây sấm nhé!',
  needsFullBody: false,
  create: () => new Balloon(),
};

class Balloon {
  constructor() { this.score = 0; this.time = DURATION; this.items = []; this.spawn = 0.3; this.done = false; this.combo = 0; }
  hud() { return { score: this.score, time: this.time }; }
  stars() { return this.score >= 600 ? 3 : this.score >= 330 ? 2 : this.score >= 120 ? 1 : 0; }

  update(dt, c) {
    this.time -= dt;
    if (this.time <= 0) { this.time = 0; this.done = true; return; }
    const prog = 1 - this.time / DURATION;
    this.spawn -= dt;
    if (this.spawn <= 0) {
      this.spawn = 0.95 - prog * 0.45;
      const r = c.H * (0.055 + Math.random() * 0.03);
      const roll = Math.random();
      const type = roll < 0.1 ? 'gold' : roll < 0.22 && prog > 0.1 ? 'storm' : 'normal';
      this.items.push({
        type, r, x: c.W * (0.08 + Math.random() * 0.84), y: c.H + r * 1.5,
        vy: -c.H * (0.13 + Math.random() * 0.08 + prog * 0.08), ph: Math.random() * 6,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      });
    }
    const hands = c.pose.ok ? c.pose.hands() : [];
    const feet = c.pose.ok ? c.pose.feet() : [];
    const reach = c.pose.scale * 0.15;
    for (const b of this.items) {
      b.y += b.vy * dt;
      b.x += Math.sin(c.t * 1.8 + b.ph) * 25 * dt;
      if (b.dead) continue;
      const touch = hands.some(h => dist(h, b) < b.r + reach) || feet.some(f => dist(f, b) < b.r + reach * 0.8);
      if (!touch) continue;
      b.dead = true;
      if (b.type === 'storm') {
        this.score = Math.max(0, this.score - 15); this.combo = 0;
        c.sfx.buzz(); c.fx.hurt(); c.fx.text('-15', b.x, b.y, '#ff6b6b', 44);
      } else {
        this.combo++;
        const pts = (b.type === 'gold' ? 30 : 10) + Math.min(10, Math.floor(this.combo / 5) * 2);
        this.score += pts;
        c.sfx.pop(); if (b.type === 'gold') c.sfx.ding();
        c.fx.burst(b.x, b.y, b.type === 'gold' ? '#ffd700' : b.color, 22);
        c.fx.text('+' + pts, b.x, b.y, b.type === 'gold' ? '#ffd700' : '#fff', b.type === 'gold' ? 52 : 40);
        if (this.combo % 10 === 0) c.fx.text(`Combo ${this.combo}! 🔥`, c.W / 2, c.H * 0.3, '#ffd166', 56, 1.3);
      }
    }
    this.items = this.items.filter(b => !b.dead && b.y > -b.r * 3);
  }

  draw(g, c) {
    for (const b of this.items) {
      if (b.type === 'storm') { emoji(g, '⛈️', b.x, b.y, b.r * 2.2); continue; }
      // dây bóng
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(b.x, b.y + b.r * 1.15);
      g.quadraticCurveTo(b.x + Math.sin(c.t * 3 + b.ph) * 10, b.y + b.r * 1.8, b.x, b.y + b.r * 2.4); g.stroke();
      // thân bóng
      const col = b.type === 'gold' ? '#ffd700' : b.color;
      const grd = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r * 1.2);
      grd.addColorStop(0, '#fff'); grd.addColorStop(0.25, col); grd.addColorStop(1, col);
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(b.x, b.y, b.r * 0.88, b.r * 1.05, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(b.x - 6, b.y + b.r * 1.12); g.lineTo(b.x + 6, b.y + b.r * 1.12); g.lineTo(b.x, b.y + b.r * 0.98); g.fill();
      if (b.type === 'gold') emoji(g, '⭐', b.x, b.y, b.r * 0.9);
    }
    if (this.time < 10 && this.time > 0) outlineText(g, Math.ceil(this.time), c.W / 2, c.H * 0.5, 120, 'rgba(255,255,255,0.5)');
  }
}
