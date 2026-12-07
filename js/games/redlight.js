// 🚦 Đèn Xanh – Đèn Đỏ — đèn xanh: nhảy múa theo nhạc; đèn đỏ: đứng im như tượng!
import { outlineText, roundRect, bar, emoji } from '../fx.js';
import { Music } from '../audio.js';

const ROUNDS = 6;
const MOVE_MIN = 0.9;     // đèn xanh: cần vận động trên mức này
const FREEZE_MAX = 1.3;   // đèn đỏ: vận động trên mức này là "bị bắt"
const rnd = (a, b) => a + Math.random() * (b - a);

export default {
  id: 'redlight', title: 'Đèn Xanh – Đèn Đỏ', icon: '🚦', color: '#f77f00',
  sub: 'Nhảy múa rồi đứng im', sub2: 'Ai đứng im giỏi hơn?',
  howTo: ['🟢 Đèn xanh: nhạc vang lên, nhảy múa thật sung!', '🔴 Đèn đỏ: nhạc tắt, đứng im như tượng đá', 'Cử động khi đèn đỏ sẽ mất một trái tim ❤️'],
  howTo2: ['🟢 Đèn xanh: cả hai cùng nhảy múa thật sung!', '🔴 Đèn đỏ: đứng im — ai cử động sẽ mất tim ❤️', 'Bạn nào nhiều điểm hơn sẽ thắng!'],
  voice: 'Đèn xanh thì nhảy múa, đèn đỏ thì đứng im như tượng nhé!',
  voice2: 'Thi đèn xanh đèn đỏ! Ai đứng im giỏi hơn nào?',
  needsLegs: false, players: [1, 2],
  create: n => new RedLight(n),
};

class RedLight {
  constructor(n) {
    this.n = n; this.round = 0; this.done = false;
    this.ps = Array.from({ length: n }, () => ({ score: 0, lives: 3, moveT: 0, caught: false }));
    this.phase = 'green'; this.left = rnd(4, 6.5); this.freezeOkT = 0; this.started = false;
  }
  get playerScores() { return this.ps.map(p => p.score); }
  get score() { return Math.max(...this.playerScores); }
  hud() {
    const label = `Lượt ${Math.min(this.round + 1, ROUNDS)}/${ROUNDS}`;
    return this.n === 1 ? { score: this.ps[0].score, lives: this.ps[0].lives, maxLives: 3, label }
      : { label, players: this.ps.map(p => ({ score: p.score, lives: p.lives, maxLives: 3 })) };
  }
  stars() { return this.score >= 900 ? 3 : this.score >= 550 ? 2 : this.score >= 200 ? 1 : 0; }
  stop() { Music.stop(); }
  xOf(i, c) { return this.n === 2 ? c.W * (i ? 0.75 : 0.25) : c.W / 2; }

  setPhase(p, c) {
    this.phase = p;
    if (p === 'green') { this.left = rnd(3.5, 6.5); Music.start(); c.say('Đèn xanh! Nhảy nào!'); }
    if (p === 'yellow') { this.left = 0.9; c.sfx.tick(); }
    if (p === 'red') {
      this.left = rnd(2.5, 4.5); this.freezeOkT = 0; Music.stop(); c.sfx.buzz(); c.say('Đèn đỏ! Đứng im!');
      for (const p of this.ps) { p.moveT = 0; p.caught = false; }
    }
  }

  update(dt, c) {
    if (!this.started) { this.started = true; this.setPhase('green', c); }
    this.left -= dt;
    const alive = i => this.ps[i].lives > 0;
    if (this.phase === 'green') {
      this.ps.forEach((p, i) => {
        const e = c.players[i].body.energy;
        if (alive(i) && e > MOVE_MIN) p.score += Math.round(dt * 30 * Math.min(3, e));
      });
      if (this.left <= 0) this.setPhase('yellow', c);
    } else if (this.phase === 'yellow') {
      if (this.left <= 0) this.setPhase('red', c);
    } else if (this.phase === 'red') {
      this.freezeOkT += dt;
      this.ps.forEach((p, i) => {
        if (this.freezeOkT <= 0.6 || p.caught || !alive(i)) return; // 0.6 giây đầu để kịp dừng lại
        const e = c.players[i].body.energy;
        p.moveT = e > FREEZE_MAX ? p.moveT + dt : Math.max(0, p.moveT - dt * 0.5);
        if (p.moveT > 0.3) {
          p.caught = true; p.lives--; c.sfx.buzz(); c.fx.hurt();
          c.fx.text('Úi! Cử động rồi! 😝', this.xOf(i, c), c.H * 0.4, '#ff6b6b', 48, 1.4);
          c.say(this.n === 2 ? `${c.players[i].name} cử động rồi!` : 'Úi, bị phát hiện rồi!');
        }
      });
      if (this.left <= 0) {
        this.ps.forEach((p, i) => {
          if (!p.caught && alive(i)) { p.score += 100; c.fx.text('Đứng im giỏi! +100', this.xOf(i, c), c.H * 0.4, '#06d6a0', 44, 1.4); }
        });
        c.sfx.good();
        this.round++;
        if (this.ps.every((p, i) => !alive(i)) || this.round >= ROUNDS) { this.done = true; Music.stop(); return; }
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
    const bw = this.n === 2 ? W * 0.3 : W * 0.4;
    const meter = (red) => this.ps.forEach((p, i) => {
      const x = this.xOf(i, c) - bw / 2, e = c.players[i].body.energy;
      if (p.lives <= 0) { outlineText(g, '😵 Hết tim', x + bw / 2, H * 0.9, 30, '#ccc'); return; }
      if (red && p.caught) { emoji(g, '🙀', x + bw / 2, H * 0.88, 50); return; }
      bar(g, x, H * 0.9, bw, 26, Math.min(1, red ? e / (FREEZE_MAX * 1.5) : e / 3),
        red ? (e > FREEZE_MAX ? '#ff4d4d' : '#4cc9f0') : (e > MOVE_MIN ? '#2dff7a' : '#ffd60a'));
      emoji(g, red ? '🗿' : '🎵', x - 28, H * 0.9 + 13 + (red ? 0 : Math.sin(c.t * 8) * 6), 40);
    });
    if (this.phase === 'green') {
      outlineText(g, 'NHẢY MÚA NÀO! 💃🕺', W / 2, y1, fs, '#2dff7a');
      const e = Math.min(...c.players.map(p => p.body.energy));
      outlineText(g, e > MOVE_MIN ? 'Tuyệt! Tiếp tục nào! 🎵' : 'Nhún nhảy mạnh hơn nữa!', W / 2, y2, fs * 0.5, '#fff');
      meter(false);
    } else if (this.phase === 'yellow') {
      outlineText(g, 'Chuẩn bị dừng…', W / 2, y1, fs, '#ffd60a');
    } else {
      outlineText(g, 'ĐỨNG IM! 🗿', W / 2, y1 + fs * 0.1, fs * 1.2, '#ff4d4d');
      emoji(g, '👀', W / 2, y2 + fs * 0.5, fs * 1.2);
      meter(true);
    }
  }
}
