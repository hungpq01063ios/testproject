// 🦘 Nhảy Lò Cò — nhảy 1 chân ở ô đơn, nhảy 2 chân ở ô đôi, đi lên rồi quay về.
import { emoji, outlineText, roundRect, panel } from '../fx.js';

// Sơ đồ ô lò cò từ dưới lên: 1 ô = nhảy lò cò 1 chân, 2 ô = nhảy bằng 2 chân
const ROWS = [[1], [2], [3], [4, 5], [6], [7, 8], [9], [10]];
const STEPS = [...ROWS.keys(), ...[...ROWS.keys()].reverse().slice(1)].map(r => ({ row: r, two: ROWS[r].length === 2 }))
  .concat([{ row: -1, two: true }]); // nhảy về "Nhà"
const LIMIT = 120;

export default {
  id: 'hopscotch', title: 'Nhảy Lò Cò', icon: '🐸', color: '#06d6a0',
  sub: 'Lên tới số 10 rồi về',
  howTo: ['Ô đơn: co 1 chân lên rồi nhảy lò cò', 'Ô đôi: nhảy bằng cả 2 chân', 'Lên tới ô 10 rồi quay về nhà thật nhanh!'],
  voice: 'Nhảy lò cò nào! Ô đơn thì co một chân, ô đôi thì nhảy hai chân.',
  needsFullBody: true,
  create: () => new Hopscotch(),
};

class Hopscotch {
  constructor() {
    this.idx = 0; this.elapsed = 0; this.mistakes = 0; this.score = 0; this.done = false;
    this.frogAnim = 1; this.prevRow = -1; this.lastSay = -9; this.won = false;
  }
  get step() { return STEPS[this.idx]; }
  hud() { return { score: this.score, time: LIMIT - this.elapsed, label: `Ô ${Math.min(this.idx, STEPS.length - 1)}/${STEPS.length - 1}` }; }
  stars() { return !this.won ? (this.idx > 7 ? 1 : 0) : this.elapsed < 45 ? 3 : this.elapsed < 75 ? 2 : 1; }

  update(dt, c) {
    this.elapsed += dt;
    this.frogAnim = Math.min(1, this.frogAnim + dt * 3);
    if (this.elapsed >= LIMIT) { this.done = true; return; }
    if (!this.said) { this.said = true; c.say('Co một chân và nhảy!'); }
    if (!c.body.events.includes('land')) return;

    const hop = c.body.lastHop, s = this.step;
    const ok = s.two ? !hop.oneFoot || hop.landFoot < 0.15 : hop.oneFoot;
    if (ok) {
      this.prevRow = this.idx === 0 ? -1 : STEPS[this.idx - 1].row;
      this.idx++; this.frogAnim = 0;
      this.score += 50; c.sfx.hop();
      c.fx.text(s.two ? 'Hai chân! 👏' : 'Lò cò! 👍', c.W / 2, c.H * 0.42, '#06d6a0', 50);
      if (this.idx === 8) { c.fx.text('Tới số 10! Quay về nào!', c.W / 2, c.H * 0.52, '#ffd166', 46, 1.6); c.say('Giỏi quá! Quay về nhà nào!'); }
      else if (this.idx >= STEPS.length) {
        this.won = true; this.done = true;
        this.score += Math.max(0, Math.round((LIMIT - this.elapsed) * 10)) - this.mistakes * 20;
        this.score = Math.max(this.score, 100);
      } else if (STEPS[this.idx].two !== s.two) c.say(STEPS[this.idx].two ? 'Hai chân' : 'Một chân');
    } else {
      this.mistakes++; c.sfx.buzz(); c.fx.hurt();
      c.fx.text(s.two ? 'Ô đôi: nhảy 2 chân nhé!' : 'Ô đơn: co 1 chân lên nhé!', c.W / 2, c.H * 0.42, '#ff6b6b', 44, 1.4);
      if (c.t - this.lastSay > 3) { c.say(s.two ? 'Nhảy bằng hai chân nhé' : 'Co một chân lên nhé'); this.lastSay = c.t; }
    }
  }

  draw(g, c) {
    const { W, H } = c;
    const cell = Math.min(H * 0.085, W * 0.075);
    const gw = cell * 2, x0 = W * 0.04, yBottom = H * 0.92;
    const cellPos = (row, k) => {
      const y = yBottom - cell * 2.05 - row * cell;
      const n = ROWS[row].length;
      return { x: x0 + (n === 1 ? cell / 2 : k * cell), y, w: n === 1 ? cell : cell, h: cell };
    };
    panel(g, x0 - 12, yBottom - cell * 9.3, gw + 24, cell * 9.3 + 12, 18, 'rgba(255,255,255,0.18)');
    // Nhà
    roundRect(g, x0, yBottom - cell * 1.0, gw, cell * 0.9, 12); g.fillStyle = '#ffd166'; g.fill();
    outlineText(g, '🏠 Nhà', x0 + gw / 2, yBottom - cell * 0.55, cell * 0.32);
    const target = this.step;
    ROWS.forEach((nums, r) => nums.forEach((n, k) => {
      const p = cellPos(r, k);
      const isT = target && target.row === r && !this.done;
      roundRect(g, p.x + 3, p.y + 3, p.w - 6, p.h - 6, 10);
      g.fillStyle = isT ? `hsl(${50 + Math.sin(c.t * 8) * 10},100%,60%)` : 'rgba(255,255,255,0.85)'; g.fill();
      g.lineWidth = 4; g.strokeStyle = '#e76f51'; g.stroke();
      outlineText(g, String(n), p.x + p.w / 2, p.y + p.h / 2, cell * 0.45, isT ? '#c1121f' : '#264653', 'center', 'rgba(255,255,255,0.9)');
    }));
    // Ếch
    const pos = row => row < 0 ? { x: x0 + gw / 2, y: yBottom - cell * 0.55 }
      : (() => { const p = cellPos(row, 0); return { x: x0 + gw / 2, y: p.y + p.h / 2 }; })();
    const curRow = this.idx === 0 ? -1 : STEPS[this.idx - 1].row;
    const a = pos(this.prevRow), b = pos(curRow), k = this.frogAnim;
    emoji(g, '🐸', a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * cell * 0.8, cell * 0.8);

    // Hướng dẫn lớn
    if (!this.done && target) {
      const txt = target.two ? 'NHẢY 2 CHÂN 🦵🦵' : 'LÒ CÒ 1 CHÂN 🦵';
      const fs = Math.min(60, W * 0.05);
      outlineText(g, txt, W / 2, c.top + fs * 0.6, fs, target.two ? '#4cc9f0' : '#ffd166');
      // trạng thái chân hiện tại
      const raised = c.body.raisedSide !== 0;
      const st = c.body.inAir ? '🚀 Đang bay!' : raised ? '🦩 Đang co 1 chân' : '🧍 Đứng 2 chân';
      outlineText(g, st, W / 2, c.top + fs * 1.6, fs * 0.55, '#fff');
    }
  }
}
