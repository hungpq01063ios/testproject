// 🐰 Chạy Đua Cùng Thỏ — chạy tại chỗ (nhấc gối thật cao) để về đích trước bạn Thỏ.
// 2 người: hai bạn đua với nhau (và với Thỏ).
import { emoji, outlineText, roundRect } from '../fx.js';

const GOAL = 70;   // số bước cần chạy
const LIMIT = 60;

export default {
  id: 'race', title: 'Chạy Đua Cùng Thỏ', icon: '🐰', color: '#4361ee',
  sub: 'Chạy tại chỗ thật nhanh', sub2: 'Hai bạn đua nhau',
  howTo: ['Chạy tại chỗ, nhấc gối thật cao', 'Mỗi bước chân giúp bạn tiến lên phía trước', 'Về đích trước bạn Thỏ 🐰 để chiến thắng!'],
  howTo2: ['Cả hai cùng chạy tại chỗ, nhấc gối thật cao', 'Bạn nào về đích trước sẽ thắng!', 'Cẩn thận, Thỏ 🐰 cũng đang chạy đấy!'],
  voice: 'Chạy tại chỗ thật nhanh để thắng bạn Thỏ nào!',
  voice2: 'Hai bạn thi chạy! Ai về đích trước nào?',
  needsLegs: true, players: [1, 2],
  create: n => new Race(n),
};

class Race {
  constructor(n) {
    this.n = n; this.rabbit = 0; this.elapsed = 0; this.done = false; this.go = false;
    this.nap = 0; this.nextNap = 6 + Math.random() * 4; this.finishT = Array(n).fill(null);
    this.rs = Array.from({ length: n }, () => ({ steps: 0, side: 0, cadence: 0, lastStepT: 0 }));
    this.score = 0; this.playerScores = Array(n).fill(0);
  }
  get steps() { return this.rs[0].steps; }
  hud() {
    return this.n === 1 ? { score: this.steps * 10, time: LIMIT - this.elapsed }
      : { time: LIMIT - this.elapsed, players: this.rs.map(r => ({ score: r.steps })) };
  }
  stars() {
    const best = Math.max(...this.rs.map(r => r.steps)) / GOAL;
    return best >= 1 && this.beatRabbit ? (this.rabbit < 0.8 ? 3 : 2) : best >= 0.5 ? 1 : 0;
  }
  resultNote() {
    return this.beatRabbit ? 'Thắng cả bạn Thỏ 🐰!' : 'Thỏ về đích trước 🐰 — lần sau cố lên!';
  }

  update(dt, c) {
    if (!this.go) { this.go = true; c.sfx.go(); }
    this.elapsed += dt;
    // Đếm bước: chân co đổi bên = 1 bước
    this.rs.forEach((r, i) => {
      if (r.steps >= GOAL) return;
      const s = c.players[i].body.raisedSide;
      if (s !== 0 && s !== r.side) {
        r.side = s; r.steps++; c.sfx.tick();
        const gap = c.t - r.lastStepT; r.lastStepT = c.t;
        if (gap < 1.5) r.cadence += (1 / Math.max(0.15, gap) - r.cadence) * 0.3;
        if (r.steps % 10 === 0 && r.steps < GOAL) c.fx.text(`${r.steps} bước! 💪`, this.n === 2 ? c.W * (i ? 0.75 : 0.25) : c.W / 2, c.H * 0.35, '#ffd166', 44);
        if (r.steps >= GOAL) { this.finishT[i] = this.elapsed; c.sfx.ding(); }
      }
      if (c.t - r.lastStepT > 1) r.cadence *= 0.95;
    });
    // Thỏ: chạy đều nhưng hay ngủ gật 💤
    if (this.nap > 0) this.nap -= dt;
    else {
      this.rabbit += dt / 28;
      this.nextNap -= dt;
      if (this.nextNap <= 0 && this.rabbit < 0.92) { this.nap = 2 + Math.random() * 2.5; this.nextNap = 5 + Math.random() * 5; c.fx.text('Thỏ ngủ gật 💤', c.W * 0.75, c.H * 0.6, '#fff', 36); }
    }
    const anyDone = this.finishT.some(t => t != null);
    if (anyDone || this.rabbit >= 1 || this.elapsed >= LIMIT) {
      this.beatRabbit = anyDone && this.rabbit < 1;
      // điểm = số bước x10, +thưởng về đích (về trước được nhiều hơn)
      this.playerScores = this.rs.map((r, i) => r.steps * 10 + (this.finishT[i] != null ? 300 + Math.round((LIMIT - this.finishT[i]) * 5) : 0));
      this.score = Math.max(...this.playerScores);
      this.done = true;
      if (this.n === 1) c.say(this.beatRabbit ? 'Bạn thắng rồi! Giỏi quá!' : 'Thỏ thắng rồi, lần sau cố lên nhé!');
    }
  }

  draw(g, c) {
    const { W, H } = c;
    const lanes = this.n + 1;
    const laneH = Math.min(80, H * (this.n === 2 ? 0.09 : 0.11)), tx = W * 0.05, tw = W * 0.9, ty = H - laneH * lanes - H * 0.05;
    roundRect(g, tx - 10, ty - 10, tw + 20, laneH * lanes + 20, 20); g.fillStyle = 'rgba(30,30,60,0.55)'; g.fill();
    for (let i = 0; i < lanes; i++) {
      roundRect(g, tx, ty + i * laneH + 4, tw, laneH - 8, 14); g.fillStyle = i === lanes - 1 ? '#f4a261' : '#e9c46a'; g.fill();
    }
    for (let k = 1; k < 10; k++) { g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(tx + tw * k / 10, ty, 3, laneH * lanes); }
    emoji(g, '🏁', tx + tw - 10, ty - laneH * 0.3, laneH * 0.8);
    const pos = k => tx + laneH * 0.5 + Math.min(1, k) * (tw - laneH);
    this.rs.forEach((r, i) => {
      const bob = r.cadence > 0.5 ? Math.abs(Math.sin(c.t * 12 + i)) * 8 : 0;
      emoji(g, '🏃', pos(r.steps / GOAL), ty + laneH * (i + 0.5) - bob, laneH * 0.85, true);
      if (this.n === 2) emoji(g, c.players[i].icon, tx + 18, ty + laneH * (i + 0.5), laneH * 0.35);
    });
    const ry = ty + laneH * (lanes - 0.5);
    emoji(g, '🐇', pos(this.rabbit), ry - (this.nap > 0 ? 0 : Math.abs(Math.sin(c.t * 10)) * 6), laneH * 0.85, true);
    if (this.nap > 0) emoji(g, '💤', pos(this.rabbit) + laneH * 0.5, ry - laneH * 0.4, laneH * 0.5);
    if (this.n === 1) outlineText(g, 'Bạn', tx + 40, ty - 22, 26, '#fff');

    const fs = Math.min(56, W * 0.05);
    if (this.n === 1) {
      const r = this.rs[0];
      outlineText(g, r.cadence > 1.5 ? 'Nhanh lắm! 🔥' : 'Nhấc gối chạy tại chỗ! 🦵', W / 2, c.top + fs * 0.6, fs, '#fff');
      outlineText(g, `${r.steps} / ${GOAL} bước`, W / 2, c.top + fs * 1.5, fs * 0.7, '#ffd166');
    } else outlineText(g, `Chạy tới ${GOAL} bước! 🦵🦵`, W / 2, c.top + fs * 1.3, fs * 0.8, '#fff');
  }
}
