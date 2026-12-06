// 🥏 Ném Đĩa Bay — vung tay thật nhanh để ném đĩa trúng mục tiêu.
import { emoji, outlineText } from '../fx.js';
import { LM, dist } from '../pose.js';

const DISCS = 15;
const THROW_SPEED = 6.5; // thân/giây

const TARGETS = [
  { kind: 'ring', icon: '🎯', r: 0.085, pts: 10, move: 0 },
  { kind: 'bird', icon: '🐦', r: 0.065, pts: 20, move: 1 },
  { kind: 'star', icon: '🌟', r: 0.05, pts: 30, move: 0.5 },
];

export default {
  id: 'disc', title: 'Ném Đĩa Bay', icon: '🥏', color: '#118ab2',
  sub: 'Vung tay ném trúng đích',
  howTo: ['Vung tay thật nhanh về phía mục tiêu để ném đĩa', 'Bia 🎯 10 điểm • Chim 🐦 20 điểm • Sao 🌟 30 điểm', `Bạn có ${DISCS} chiếc đĩa — ném thật chuẩn nhé!`],
  voice: 'Vung tay thật nhanh để ném đĩa trúng mục tiêu nào!',
  needsFullBody: false,
  create: () => new Disc(),
};

class Disc {
  constructor() {
    this.score = 0; this.left = DISCS; this.flying = []; this.targets = []; this.cool = 0; this.done = false;
    this.hits = 0; this.time = 90;
  }
  hud() { return { score: this.score, time: this.time, label: `🥏 x ${this.left}` }; }
  stars() { return this.score >= 220 ? 3 : this.score >= 130 ? 2 : this.score >= 50 ? 1 : 0; }

  spawnTarget(c) {
    const roll = Math.random();
    const T = roll < 0.5 ? TARGETS[0] : roll < 0.8 ? TARGETS[1] : TARGETS[2];
    const r = c.H * T.r;
    // tránh đặt mục tiêu ngay trên người chơi
    const cx = c.pose.ok ? c.pose.shoulderMid.x : c.W / 2;
    let x, tries = 0;
    do { x = c.W * (0.1 + Math.random() * 0.8); } while (Math.abs(x - cx) < c.W * 0.15 && ++tries < 10);
    this.targets.push({ ...T, r, x, y: c.H * (0.15 + Math.random() * 0.45), vx: T.move * c.W * 0.12 * (Math.random() < 0.5 ? -1 : 1), born: c.t, ph: Math.random() * 6 });
  }

  update(dt, c) {
    this.time -= dt;
    while (this.targets.length < 3) this.spawnTarget(c);
    this.cool = Math.max(0, this.cool - dt);

    // phát hiện cú ném
    if (this.left > 0 && this.cool <= 0 && c.pose.ok) {
      const sm = c.pose.shoulderMid;
      for (const wr of [LM.L_WR, LM.R_WR]) {
        if (!c.pose.vis(wr)) continue;
        const sp = c.pose.speed(wr);
        if (sp < THROW_SPEED) continue;
        const p = c.pose.p(wr), v = c.pose.vel[wr];
        const outward = v.x * (p.x - sm.x) > 0 || v.y < -0.5 * Math.hypot(v.x, v.y);
        if (!outward) continue;
        const n = Math.hypot(v.x, v.y);
        const spd = Math.min(c.H * 2.4, Math.max(c.H * 1.3, n * 1.2));
        this.flying.push({ x: p.x, y: p.y, vx: v.x / n * spd, vy: v.y / n * spd, age: 0, spin: (v.x > 0 ? 1 : -1) * 0.6 });
        this.left--; this.cool = 0.7; c.sfx.whoosh();
        break;
      }
    }

    for (const t of this.targets) {
      t.x += t.vx * dt; t.y += Math.sin(c.t * 2 + t.ph) * 15 * dt;
      if (t.x < t.r || t.x > c.W - t.r) t.vx *= -1;
    }
    for (const d of this.flying) {
      d.age += dt;
      // đĩa bay hơi lượn cong
      const a = d.spin * dt, cs = Math.cos(a), sn = Math.sin(a);
      [d.vx, d.vy] = [d.vx * cs - d.vy * sn, d.vx * sn + d.vy * cs];
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.size = c.H * 0.06 * (1 - Math.min(0.4, d.age * 0.25));
      for (const t of this.targets) {
        if (t.hit || dist(d, t) > t.r + d.size * 0.5) continue;
        t.hit = true; d.dead = true; this.hits++;
        this.score += t.pts; c.sfx.ding(); c.fx.burst(t.x, t.y, '#ffd166', 26);
        c.fx.text(`+${t.pts}`, t.x, t.y - t.r, '#ffd166', 50);
        if (this.hits % 3 === 0) c.say(['Giỏi quá!', 'Tuyệt vời!', 'Chuẩn luôn!'][this.hits % 3]);
        break;
      }
      if (d.x < -100 || d.x > c.W + 100 || d.y < -100 || d.y > c.H + 100 || d.age > 3) d.dead = true;
    }
    this.flying = this.flying.filter(d => !d.dead);
    this.targets = this.targets.filter(t => !t.hit);
    if ((this.left === 0 && this.flying.length === 0) || this.time <= 0) { this.time = Math.max(0, this.time); this.done = true; }
  }

  draw(g, c) {
    for (const t of this.targets) {
      g.beginPath(); g.arc(t.x, t.y, t.r * 1.05, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fill();
      emoji(g, t.icon, t.x, t.y, t.r * 1.8, t.kind === 'bird' && t.vx > 0);
    }
    for (const d of this.flying) {
      g.save(); g.translate(d.x, d.y); g.rotate(d.age * 20);
      emoji(g, '🥏', 0, 0, d.size); g.restore();
    }
    // đĩa sẵn sàng trên tay
    if (this.left > 0 && c.pose.ok) {
      const ready = this.cool <= 0;
      for (const wr of [LM.L_WR, LM.R_WR]) {
        if (!c.pose.vis(wr)) continue;
        const p = c.pose.p(wr);
        g.globalAlpha = ready ? 1 : 0.35;
        emoji(g, '🥏', p.x, p.y, c.H * 0.06);
        g.globalAlpha = 1;
      }
    }
    if (this.left === DISCS && this.flying.length === 0)
      outlineText(g, 'Vung tay thật nhanh để ném! 💨', c.W / 2, c.H * 0.88, Math.min(44, c.W * 0.04), '#fff');
  }
}
