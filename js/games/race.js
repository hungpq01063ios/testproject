// 🐰 Chạy Đua Cùng Thỏ — chạy tại chỗ (nhấc gối thật cao) để về đích trước bạn Thỏ.
import { emoji, outlineText, roundRect } from '../fx.js';

const GOAL = 70;   // số bước cần chạy
const LIMIT = 60;

export default {
  id: 'race', title: 'Chạy Đua Cùng Thỏ', icon: '🐰', color: '#4361ee',
  sub: 'Chạy tại chỗ thật nhanh',
  howTo: ['Chạy tại chỗ, nhấc gối thật cao', 'Mỗi bước chân giúp bạn tiến lên phía trước', 'Về đích trước bạn Thỏ 🐰 để chiến thắng!'],
  voice: 'Chạy tại chỗ thật nhanh để thắng bạn Thỏ nào!',
  needsFullBody: true,
  create: () => new Race(),
};

class Race {
  constructor() {
    this.steps = 0; this.side = 0; this.rabbit = 0; this.elapsed = 0; this.done = false; this.score = 0;
    this.nap = 0; this.nextNap = 6 + Math.random() * 4; this.win = null; this.go = false; this.cadence = 0; this.lastStepT = 0;
  }
  hud() { return { score: this.steps * 10, time: LIMIT - this.elapsed }; }
  stars() { return this.win ? (this.rabbit < 0.8 ? 3 : 2) : this.steps >= GOAL * 0.5 ? 1 : 0; }

  update(dt, c) {
    if (!this.go) { this.go = true; c.sfx.go(); }
    this.elapsed += dt;
    // Đếm bước: chân co đổi bên = 1 bước
    const s = c.body.raisedSide;
    if (s !== 0 && s !== this.side) {
      this.side = s; this.steps++; c.sfx.tick();
      const gap = c.t - this.lastStepT; this.lastStepT = c.t;
      if (gap < 1.5) this.cadence += (1 / Math.max(0.15, gap) - this.cadence) * 0.3;
      if (this.steps % 10 === 0 && this.steps < GOAL) c.fx.text(`${this.steps} bước! 💪`, c.W / 2, c.H * 0.35, '#ffd166', 44);
    }
    if (c.t - this.lastStepT > 1) this.cadence *= 0.95;
    // Thỏ: chạy đều nhưng hay ngủ gật 💤
    if (this.nap > 0) this.nap -= dt;
    else {
      this.rabbit += dt / 28;
      this.nextNap -= dt;
      if (this.nextNap <= 0 && this.rabbit < 0.92) { this.nap = 2 + Math.random() * 2.5; this.nextNap = 5 + Math.random() * 5; c.fx.text('Thỏ ngủ gật 💤', c.W * 0.75, c.H * 0.6, '#fff', 36); }
    }
    const me = this.steps / GOAL;
    if (me >= 1 || this.rabbit >= 1 || this.elapsed >= LIMIT) {
      this.win = me >= 1 && me >= this.rabbit;
      this.score = this.steps * 10 + (this.win ? 300 + Math.round((LIMIT - this.elapsed) * 5) : 0);
      this.done = true;
      c.say(this.win ? 'Bạn thắng rồi! Giỏi quá!' : 'Thỏ thắng rồi, lần sau cố lên nhé!');
    }
  }

  draw(g, c) {
    const { W, H } = c;
    const tx = W * 0.05, tw = W * 0.9, laneH = Math.min(90, H * 0.11), ty = H - laneH * 2 - H * 0.05;
    roundRect(g, tx - 10, ty - 10, tw + 20, laneH * 2 + 20, 20); g.fillStyle = 'rgba(30,30,60,0.55)'; g.fill();
    for (let i = 0; i < 2; i++) {
      roundRect(g, tx, ty + i * laneH + 4, tw, laneH - 8, 14); g.fillStyle = i ? '#f4a261' : '#e9c46a'; g.fill();
    }
    for (let k = 1; k < 10; k++) { g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(tx + tw * k / 10, ty, 3, laneH * 2); }
    emoji(g, '🏁', tx + tw - 10, ty - laneH * 0.3, laneH * 0.8);
    const me = Math.min(1, this.steps / GOAL);
    const bob = this.cadence > 0.5 ? Math.abs(Math.sin(c.t * 12)) * 8 : 0;
    emoji(g, '🏃', tx + laneH * 0.5 + me * (tw - laneH), ty + laneH * 0.5 - bob, laneH * 0.85, true);
    emoji(g, '🐇', tx + laneH * 0.5 + Math.min(1, this.rabbit) * (tw - laneH), ty + laneH * 1.5 - (this.nap > 0 ? 0 : Math.abs(Math.sin(c.t * 10)) * 6), laneH * 0.85, true);
    if (this.nap > 0) emoji(g, '💤', tx + laneH + Math.min(1, this.rabbit) * (tw - laneH), ty + laneH * 1.1, laneH * 0.5);
    outlineText(g, 'Bạn', tx + 40, ty - 22, 26, '#fff');

    const fs = Math.min(56, W * 0.05);
    outlineText(g, this.cadence > 1.5 ? 'Nhanh lắm! 🔥' : 'Nhấc gối chạy tại chỗ! 🦵', W / 2, c.top + fs * 0.6, fs, '#fff');
    outlineText(g, `${this.steps} / ${GOAL} bước`, W / 2, c.top + fs * 1.5, fs * 0.7, '#ffd166');
  }
}
