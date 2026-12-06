// 🚦 Đèn Xanh – Đèn Đỏ — đèn xanh: nhảy múa theo nhạc; đèn đỏ: đứng im như tượng!
import { outlineText, roundRect, bar, emoji } from '../fx.js';
import { Music } from '../audio.js';

const ROUNDS = 6;
const MOVE_MIN = 0.9;     // đèn xanh: cần vận động trên mức này
const FREEZE_MAX = 1.3;   // đèn đỏ: vận động trên mức này là "bị bắt"
const rnd = (a, b) => a + Math.random() * (b - a);

export default {
  id: 'redlight', title: 'Đèn Xanh – Đèn Đỏ', icon: '🚦', color: '#f77f00',
  sub: 'Nhảy múa rồi đứng im',
  howTo: ['🟢 Đèn xanh: nhạc vang lên, nhảy múa thật sung!', '🔴 Đèn đỏ: nhạc tắt, đứng im như tượng đá', 'Cử động khi đèn đỏ sẽ mất một trái tim ❤️'],
  voice: 'Đèn xanh thì nhảy múa, đèn đỏ thì đứng im như tượng nhé!',
  needsFullBody: false,
  create: () => new RedLight(),
};

class RedLight {
  constructor() {
    this.score = 0; this.lives = 3; this.round = 0; this.done = false;
    this.phase = 'green'; this.left = rnd(4, 6.5); this.moveT = 0; this.caught = false; this.freezeOkT = 0;
    this.started = false; this.dance = 0;
  }
  hud() { return { score: this.score, lives: this.lives, maxLives: 3, label: `Lượt ${Math.min(this.round + 1, ROUNDS)}/${ROUNDS}` }; }
  stars() { return this.score >= 900 ? 3 : this.score >= 550 ? 2 : this.score >= 200 ? 1 : 0; }
  stop() { Music.stop(); }

  setPhase(p, c) {
    this.phase = p;
    if (p === 'green') { this.left = rnd(3.5, 6.5); Music.start(); c.say('Đèn xanh! Nhảy nào!'); }
    if (p === 'yellow') { this.left = 0.9; c.sfx.tick(); }
    if (p === 'red') { this.left = rnd(2.5, 4.5); this.moveT = 0; this.caught = false; this.freezeOkT = 0; Music.stop(); c.sfx.buzz(); c.say('Đèn đỏ! Đứng im!'); }
  }

  update(dt, c) {
    if (!this.started) { this.started = true; this.setPhase('green', c); }
    const e = c.body.energy;
    this.left -= dt;
    if (this.phase === 'green') {
      if (e > MOVE_MIN) { this.dance += dt; this.score += Math.round(dt * 30 * Math.min(3, e)); }
      if (this.left <= 0) this.setPhase('yellow', c);
    } else if (this.phase === 'yellow') {
      if (this.left <= 0) this.setPhase('red', c);
    } else if (this.phase === 'red') {
      this.freezeOkT += dt;
      if (this.freezeOkT > 0.6 && !this.caught) { // 0.6 giây đầu để kịp dừng lại
        this.moveT = e > FREEZE_MAX ? this.moveT + dt : Math.max(0, this.moveT - dt * 0.5);
        if (this.moveT > 0.3) {
          this.caught = true; this.lives--; c.sfx.buzz(); c.fx.hurt();
          c.fx.text('Úi! Cử động rồi! 😝', c.W / 2, c.H * 0.4, '#ff6b6b', 52, 1.4);
          c.say('Úi, bị phát hiện rồi!');
        }
      }
      if (this.left <= 0) {
        if (!this.caught) { this.score += 100; c.sfx.good(); c.fx.good(); c.fx.text('Đứng im giỏi quá! +100', c.W / 2, c.H * 0.4, '#06d6a0', 48, 1.4); }
        this.round++;
        if (this.lives <= 0 || this.round >= ROUNDS) { this.done = true; Music.stop(); return; }
        this.setPhase('green', c);
      }
    }
  }

  draw(g, c) {
    const { W, H } = c;
    // Cột đèn giao thông
    const lw = Math.min(110, W * 0.09), lh = lw * 2.6, lx = W - lw - W * 0.03, ly = c.top + 10;
    roundRect(g, lx, ly, lw, lh, 20); g.fillStyle = '#222'; g.fill();
    g.lineWidth = 5; g.strokeStyle = '#555'; g.stroke();
    const lights = [['red', '#ff2d2d'], ['yellow', '#ffd60a'], ['green', '#2dff7a']];
    lights.forEach(([p, col], i) => {
      g.beginPath(); g.arc(lx + lw / 2, ly + lh * (0.19 + i * 0.31), lw * 0.36, 0, Math.PI * 2);
      const on = this.phase === p;
      g.fillStyle = on ? col : '#3a3a3a'; g.shadowColor = on ? col : 'transparent'; g.shadowBlur = on ? 40 : 0; g.fill();
    });
    g.shadowBlur = 0;

    const fs = Math.min(64, W * 0.055), y1 = c.top + fs * 0.6, y2 = c.top + fs * 1.6;
    if (this.phase === 'green') {
      outlineText(g, 'NHẢY MÚA NÀO! 💃🕺', W / 2, y1, fs, '#2dff7a');
      const e = c.body.energy;
      outlineText(g, e > MOVE_MIN ? 'Tuyệt! Tiếp tục nào! 🎵' : 'Nhún nhảy mạnh hơn nữa!', W / 2, y2, fs * 0.5, '#fff');
      bar(g, W * 0.3, H * 0.9, W * 0.4, 26, Math.min(1, e / 3), e > MOVE_MIN ? '#2dff7a' : '#ffd60a');
      emoji(g, '🎵', W * 0.27, H * 0.9 + 13 + Math.sin(c.t * 8) * 6, 40);
    } else if (this.phase === 'yellow') {
      outlineText(g, 'Chuẩn bị dừng…', W / 2, y1, fs, '#ffd60a');
    } else {
      outlineText(g, 'ĐỨNG IM! 🗿', W / 2, y1 + fs * 0.1, fs * 1.2, '#ff4d4d');
      emoji(g, this.caught ? '🙀' : '👀', W / 2, y2 + fs * 0.5, fs * 1.2);
      if (!this.caught) {
        const e = c.body.energy;
        bar(g, W * 0.3, H * 0.9, W * 0.4, 26, Math.min(1, e / (FREEZE_MAX * 1.5)), e > FREEZE_MAX ? '#ff4d4d' : '#4cc9f0');
        outlineText(g, 'Độ rung', W * 0.3 - 70, H * 0.9 + 13, 26, '#fff');
      }
    }
  }
}
