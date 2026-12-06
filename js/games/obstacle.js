// 🧱 Vượt Chướng Ngại — khúc gỗ lăn tới thì NHẢY, chim bay tới thì CÚI.
import { emoji, outlineText } from '../fx.js';
import { LM } from '../pose.js';

const DURATION = 60;

export default {
  id: 'obstacle', title: 'Vượt Chướng Ngại', icon: '🪵', color: '#e76f51',
  sub: 'Nhảy qua gỗ, cúi né chim',
  howTo: ['🪵 Khúc gỗ lăn tới: bật NHẢY thật cao!', '🦅 Chim bay tới: NGỒI XỔM xuống để né', 'Bạn có 3 trái tim ❤️ — cố gắng lên!'],
  voice: 'Khúc gỗ tới thì nhảy, chim bay tới thì ngồi xuống nhé!',
  needsFullBody: true,
  create: () => new Obstacle(),
};

class Obstacle {
  constructor() { this.score = 0; this.lives = 3; this.time = DURATION; this.items = []; this.spawn = 2.5; this.done = false; this.passed = 0; this.warned = null; }
  hud() { return { score: this.score, time: this.time, lives: this.lives, maxLives: 3 }; }
  stars() { return this.score >= 220 ? 3 : this.score >= 120 ? 2 : this.score >= 40 ? 1 : 0; }

  update(dt, c) {
    this.time -= dt;
    if (this.time <= 0 || this.lives <= 0) { this.time = Math.max(0, this.time); this.done = true; return; }
    const prog = 1 - this.time / DURATION;
    const speed = c.W * (0.3 + prog * 0.25);
    this.spawn -= dt;
    if (this.spawn <= 0) {
      this.spawn = 2.4 - prog * 0.9 + Math.random() * 0.6;
      const fromLeft = Math.random() < 0.5;
      this.items.push({ type: Math.random() < 0.55 ? 'low' : 'high', x: fromLeft ? -60 : c.W + 60, dir: fromLeft ? 1 : -1, spd: speed, done: false, rot: 0 });
    }
    const px = c.pose.ok ? c.pose.hipMid.x : c.W / 2;
    let nearest = null;
    for (const o of this.items) {
      const prevSide = Math.sign(px - o.x);
      o.x += o.dir * o.spd * dt; o.rot += o.dir * dt * 6;
      const eta = (px - o.x) * o.dir / o.spd;
      if (!o.done && eta > 0 && (!nearest || eta < nearest.eta)) nearest = { o, eta };
      if (!o.done && Math.sign(px - o.x) !== prevSide) {
        o.done = true;
        const ok = o.type === 'low' ? c.body.jumpedWithin(c.t, 0.35) : c.body.duckedWithin(c.t, 0.45);
        if (ok) { this.passed++; this.score += 10 + Math.min(20, this.passed); c.sfx.good(); c.fx.text(o.type === 'low' ? 'Nhảy giỏi! 🦘' : 'Né đẹp! 😎', px, c.H * 0.3, '#06d6a0', 48); }
        else { this.lives--; o.hit = true; c.sfx.buzz(); c.fx.hurt(); c.fx.text('Ui da! 💥', px, c.H * 0.3, '#ff6b6b', 52); }
      }
    }
    this.items = this.items.filter(o => o.x > -200 && o.x < c.W + 200);
    // cảnh báo khi sắp tới
    this.warn = nearest && nearest.eta < 1.3 ? nearest.o.type : null;
    if (this.warn && this.warned !== nearest.o) { this.warned = nearest.o; c.say(this.warn === 'low' ? 'Nhảy!' : 'Cúi xuống!'); }
  }

  draw(g, c) {
    const { W, H, pose } = c;
    const ankleY = pose.ok && pose.vis(LM.L_AN, 0.3) ? (pose.p(LM.L_AN).y + pose.p(LM.R_AN).y) / 2 : H * 0.85;
    const headY = pose.ok ? pose.p(LM.NOSE).y : H * 0.25;
    const sz = Math.max(60, pose.ok ? pose.scale * 0.8 : H * 0.1);
    // mặt đất
    g.fillStyle = 'rgba(120,200,80,0.35)'; g.fillRect(0, Math.min(H - 20, ankleY + sz * 0.3), W, H);
    for (const o of this.items) {
      g.globalAlpha = o.hit ? 0.4 : 1;
      if (o.type === 'low') {
        g.save(); g.translate(o.x, ankleY - sz * 0.15); g.rotate(o.rot);
        emoji(g, '🪵', 0, 0, sz); g.restore();
      } else emoji(g, '🦅', o.x, headY + Math.sin(c.t * 10) * 6, sz * 1.1, o.dir > 0);
      g.globalAlpha = 1;
    }
    if (this.warn) {
      const fs = Math.min(90, W * 0.08) * (1 + Math.sin(c.t * 14) * 0.06);
      outlineText(g, this.warn === 'low' ? 'NHẢY! ⬆️' : 'CÚI XUỐNG! ⬇️', W / 2, c.top + fs * 0.6, fs, this.warn === 'low' ? '#ffd166' : '#4cc9f0');
    }
  }
}
