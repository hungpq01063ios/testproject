// 🦊 Cáo Nhỏ Phiêu Lưu — game đi cảnh (platformer) điều khiển bằng cơ thể.
// Chạy tại chỗ = Cáo chạy tới • Bật nhảy (hoặc giơ 2 tay) = nhảy • Ngồi xổm = cúi né • Vung tay = ném sao.
// Thân thiện với trẻ: tới mép hố / bụi gai Cáo tự dừng chờ bé nhảy, không cần canh thời điểm.
import { emoji, outlineText, roundRect } from '../fx.js';
import { LM } from '../pose.js';

const ROWS = 11, GROUND = 9;          // lưới 11 hàng, mặt đất ở hàng 9
const G = 32, JUMP_V = 14, JUMP_VX = 4.5, MAX_RUN = 5.5;
const STAND_H = 1.35, DUCK_H = 0.75, PW = 0.7;
const JUMP_HIP = 0.25;                // hông cao hơn mốc đứng (theo thân) thì tính là nhảy — cao hơn nhịp nhún khi chạy
const THROW_SPEED = 6.5;
const BAT_SPEED = 3.5;     // dơi bay chậm để bé kịp cúi

// ---------- Màn chơi (dựng từ các "khối" để dễ thiết kế thêm) ----------
const LEVELS = [
  { name: 'Đồng Cỏ Xanh', theme: 'meadow', spec: [
    ['flat', 6], ['flat', 5, 1], ['wall', 1], ['flat', 5], ['gap', 2], ['flat', 4, 1], ['snail'],
    ['plat', 4, 2, 'fruit'], ['flat', 2], ['spike', 1], ['flat', 4, 1], ['check'],
    ['gap', 2], ['flat', 3], ['wall', 2], ['flat', 4, 1], ['bat'], ['heart'], ['snail'],
    ['plat', 3, 3, 'star'], ['gap', 3], ['flat', 5, 1], ['goal'],
  ] },
  { name: 'Rừng Cổ Thụ', theme: 'forest', spec: [
    ['flat', 6], ['flat', 4, 1], ['bat'], ['wall', 1], ['wall', 2], ['flat', 4, 1], ['gapPlat'],
    ['flat', 3, 1], ['snail'], ['spike', 2], ['flat', 4], ['bat'], ['check'],
    ['plat', 5, 2, 'fruit'], ['gap', 3], ['flat', 3, 1], ['snail'], ['bat'], ['heart'],
    ['wall', 2], ['flat', 3], ['gapPlat'], ['flat', 4, 1], ['plat', 3, 3, 'star'], ['goal'],
  ] },
  { name: 'Núi Tuyết', theme: 'snow', spec: [
    ['flat', 6], ['flat', 4, 1], ['gap', 3], ['flat', 3], ['snail'], ['bat'], ['spike', 2], ['flat', 4, 1],
    ['gapPlat'], ['flat', 3], ['wall', 1], ['wall', 2], ['flat', 3, 1], ['check'], ['bat'], ['snail'],
    ['plat', 4, 3, 'star'], ['gap', 3], ['flat', 3, 1], ['heart'], ['spike', 2], ['flat', 3], ['bat'],
    ['gapPlat'], ['flat', 4, 1], ['snail'], ['wall', 2], ['flat', 5, 1], ['goal'],
  ] },
];

function buildLevel(spec) {
  const grid = Array.from({ length: ROWS }, () => []);
  const objs = []; let col = 0;
  const ground = c => { for (let r = GROUND; r < ROWS; r++) grid[r][c] = 'G'; };
  const flat = (n, fruit) => { for (let i = 0; i < n; i++, col++) { ground(col); if (fruit) objs.push({ type: 'fruit', x: col + 0.5, y: GROUND - 0.9, k: col }); } };
  const ops = {
    flat, gap: n => { col += n; },
    wall: h => { ground(col); for (let k = 1; k <= h; k++) grid[GROUND - k][col] = 'B'; col++; },
    spike: n => { for (let i = 0; i < n; i++, col++) { ground(col); objs.push({ type: 'spike', x: col, y: GROUND - 1 }); } },
    plat: (len, h, item) => {
      const s = col + 1; flat(len + 4); // chừa 3 ô đất sau bục để bé không rơi thẳng xuống hố kế tiếp
      for (let i = 0; i < len; i++) {
        grid[GROUND - h][s + i] = 'P';
        if (item === 'fruit') objs.push({ type: 'fruit', x: s + i + 0.5, y: GROUND - h - 0.9, k: s + i });
      }
      if (item === 'star') objs.push({ type: 'star', x: s + len / 2, y: GROUND - h - 1 });
    },
    // hố rộng có một bục nhỏ ở giữa: phải nhảy 2 lần
    gapPlat: () => { flat(1); const s = col; col += 6; grid[GROUND - 1][s + 2] = 'P'; grid[GROUND - 1][s + 3] = 'P'; objs.push({ type: 'fruit', x: s + 3, y: GROUND - 2, k: s }); },
    snail: () => { objs.push({ type: 'snail', x: col + 5, y: GROUND - 0.7, w: 0.9, h: 0.7, dir: -1 }); flat(8); },
    bat: () => { objs.push({ type: 'bat', x: col + 7, y: GROUND - 1.25, r: 0.32, active: false }); flat(8); },
    check: () => { objs.push({ type: 'check', x: col + 1 }); flat(3); },
    heart: () => { objs.push({ type: 'heart', x: col + 1.5, y: GROUND - 2.3 }); flat(3); },
    goal: () => { objs.push({ type: 'goal', x: col + 2 }); flat(12); },
  };
  for (const [op, ...args] of spec) ops[op](...args);
  return { grid, objs, cols: col };
}

const THEMES = {
  meadow: { sky: ['#6ec6ff', '#c9f0ff'], hill: '#7bd389', hill2: '#5fbf6f', grass: '#4caf50', soil: '#a0703c', soil2: '#8a5a2b', decor: ['🌳', '🌼', '🌷'] },
  forest: { sky: ['#4f9d69', '#b5e3a1'], hill: '#3f8f4f', hill2: '#2f7a3f', grass: '#2e7d32', soil: '#7a5230', soil2: '#5e3d22', decor: ['🌲', '🍄', '🌲'] },
  snow: { sky: ['#8ec5ff', '#eef7ff'], hill: '#dfeefc', hill2: '#c6dcf2', grass: '#f5fbff', soil: '#9fb7cc', soil2: '#7f99b0', decor: ['⛄', '🌲', '❄️'] },
};
const FRUITS = ['🍎', '🍓', '🍌', '🍊', '🍇'];

export default {
  id: 'adventure', title: 'Cáo Nhỏ Phiêu Lưu', icon: '🦊', color: '#ff8c42',
  sub: 'Chạy, nhảy qua 3 màn',
  howTo: ['🏃 Chạy tại chỗ để Cáo Nhỏ chạy tới phía trước', '🦘 Bật nhảy (hoặc giơ 2 tay) để nhảy qua hố, tường', '⬇️ Ngồi xổm né dơi 🦇 • 💨 Vung tay ném sao ✨'],
  voice: 'Chạy tại chỗ để Cáo Nhỏ chạy, bật nhảy để nhảy qua hố, ngồi xổm để né dơi nhé!',
  needsLegs: true, players: [1], fullscreen: true, pip: true,
  create: () => new Adventure(),
};

class Adventure {
  constructor() {
    this.score = 0; this.hearts = 3; this.done = false; this.won = false;
    this.fruitsGot = 0; this.fruitsTotal = 0; this.elapsed = 0;
    this.side = 0; this.cadence = 0; this.lastStepT = -9; this.handsUp = false; this.wasHigh = false;
    this.throwCool = 0; this.shots = []; this.prompt = null; this.lastSay = {}; this.idleT = 0;
    this.loadLevel(0);
  }
  hud() { return { score: this.score, lives: this.hearts, maxLives: 3, label: `Màn ${this.li + 1}/3 🍎${this.fruitsGot}` }; }
  stars() {
    if (!this.won) return this.li >= 1 ? 1 : 0;
    return this.fruitsGot / Math.max(1, this.fruitsTotal) >= 0.7 ? 3 : 2;
  }
  resultNote() { return this.won ? `Về đích cả 3 màn! 🍎 ${this.fruitsGot}/${this.fruitsTotal}` : `Dừng ở màn ${this.li + 1}: ${LEVELS[this.li].name}`; }

  loadLevel(i) {
    this.li = i; const L = LEVELS[i];
    Object.assign(this, buildLevel(L.spec));
    this.theme = THEMES[L.theme];
    this.fruitsTotal += this.objs.filter(o => o.type === 'fruit').length;
    this.pl = { x: 2, y: GROUND - STAND_H, vx: 0, vy: 0, h: STAND_H, ground: true, coyote: 0, jumpBuf: 0, inv: 0, phase: 0, air: false };
    this.checkX = 2; this.camX = 0; this.clearT = 0; this.shots = [];
    this.intro = 2.2; // hiện tên màn
  }

  solid(c, r) {
    if (c < 0) return true;
    if (r < 0 || r >= ROWS) return false;
    const t = this.grid[r][c];
    return t === 'G' || t === 'B' || t === 'P';
  }
  hazardAt(c) { return this.objs.some(o => o.type === 'spike' && !o.dead && o.x === c); }
  /** Có chỗ đặt chân phía dưới cột c (trong vòng 4 hàng) không — để biết đâu là hố sâu. */
  floorBelow(c, fromRow) { for (let r = fromRow; r < Math.min(ROWS, fromRow + 4); r++) if (this.solid(c, r)) return true; return false; }

  // ---------- Đọc cơ thể ----------
  readBody(dt, c) {
    const pose = c.pose, body = c.body;
    const inp = { jump: false, duck: false, throw: false };
    // chạy tại chỗ: chân co đổi bên = 1 bước
    const s = body.raisedSide;
    if (s !== 0 && s !== this.side) {
      this.side = s;
      const gap = c.t - this.lastStepT; this.lastStepT = c.t;
      if (gap < 1.2) this.cadence += (1 / Math.max(0.15, gap) - this.cadence) * 0.35;
      else this.cadence = Math.max(this.cadence, 1.5);
    }
    if (c.t - this.lastStepT > 0.7) this.cadence = Math.max(0, this.cadence - dt * 6);
    // nhảy: hông bật cao rõ rệt, hoặc giơ hai tay lên quá đầu (cho bé chưa bật nhảy được)
    const high = body.height > JUMP_HIP && body.duck < 0;
    if (high && !this.wasHigh) { inp.jump = true; this.wasHigh = true; } // mỗi cú bật chỉ tính 1 lần
    else if (body.height < JUMP_HIP * 0.5) this.wasHigh = false;
    if (pose.ok) {
      const nose = pose.p(LM.NOSE), up = [LM.L_WR, LM.R_WR].every(w => pose.vis(w) && pose.p(w).y < nose.y - 0.15 * pose.scale);
      if (up && !this.handsUp) inp.jump = true;
      this.handsUp = up;
      // ném sao: vung cổ tay thật nhanh
      if (this.throwCool <= 0) for (const w of [LM.L_WR, LM.R_WR]) if (pose.vis(w) && pose.speed(w) > THROW_SPEED) { inp.throw = true; break; }
    }
    // cúi: có độ trễ — đã cúi thì giữ đến khi đứng lên rõ ràng (mốc đứng có thể trôi khi ngồi lâu)
    this.ducked = this.ducked ? body.duck > 0.15 : body.ducking;
    inp.duck = this.ducked;
    return inp;
  }

  // ---------- Cập nhật ----------
  update(dt, c) {
    this.elapsed += dt;
    this.T = c.H / ROWS; this.viewCols = c.W / this.T;
    if (this.intro > 0) this.intro -= dt;
    if (this.clearT > 0) { // ăn mừng qua màn
      this.clearT -= dt;
      if (this.clearT <= 0) {
        if (this.li + 1 < LEVELS.length) { this.loadLevel(this.li + 1); c.say(`Màn ${this.li + 1}: ${LEVELS[this.li].name}`); }
        else { this.won = true; this.done = true; }
      }
      return;
    }
    const inp = this.readBody(dt, c);
    this.throwCool = Math.max(0, this.throwCool - dt);
    const p = this.pl;
    p.inv = Math.max(0, p.inv - dt);

    // tốc độ chạy theo nhịp bước chân
    // có dơi bay tới: Cáo tự đứng lại chờ bé cúi né (hoặc ném sao)
    this.batAhead = this.objs.some(o => o.type === 'bat' && !o.dead && o.active && o.x - p.x > -0.5 && o.x - p.x < 7.5);
    const target = p.h < STAND_H || this.batAhead ? 0 : Math.min(MAX_RUN, this.cadence * 1.5);
    if (p.ground) p.vx += (target - p.vx) * Math.min(1, dt * 6);

    // cúi
    const wantDuck = inp.duck && p.ground;
    if (wantDuck && p.h === STAND_H) { p.y += STAND_H - DUCK_H; p.h = DUCK_H; }
    if (!wantDuck && p.h === DUCK_H) { p.y -= STAND_H - DUCK_H; p.h = STAND_H; }

    // nhảy (có đệm thời gian + "coyote" để dễ nhảy)
    if (inp.jump) p.jumpBuf = 0.3;
    p.jumpBuf -= dt; p.coyote = p.ground ? 0.15 : p.coyote - dt;
    if (p.jumpBuf > 0 && p.coyote > 0 && p.h === STAND_H) {
      p.vy = -JUMP_V; p.vx = Math.max(p.vx, JUMP_VX); p.ground = false; p.coyote = 0; p.jumpBuf = 0;
      c.sfx.hop();
    }
    if (inp.throw) {
      this.throwCool = 0.5;
      this.shots.push({ x: p.x + PW, y: p.y + p.h * 0.4, vx: 10, life: 1.2 });
      c.sfx.whoosh();
    }

    // vật lý (chia nhỏ bước cho chắc)
    const steps = 2, h = dt / steps;
    this.blocked = null;
    for (let i = 0; i < steps; i++) this.physics(h);
    if (p.ground) { p.phase += p.vx * dt * 2.2; }
    if (Math.abs(p.vx) < 0.1 && p.ground) this.idleT += dt; else this.idleT = 0;

    // rơi xuống hố
    if (p.y > ROWS + 1) this.hurt(c, true);

    this.updateObjects(dt, c);
    this.updateShots(dt, c);
    this.camX = Math.max(0, p.x - this.viewCols * 0.3);
    this.updatePrompt(c);
  }

  physics(dt) {
    const p = this.pl;
    // trục X
    p.x += p.vx * dt;
    if (p.vx > 0) {
      const cR = Math.floor(p.x + PW);
      for (let r = Math.floor(p.y); r <= Math.floor(p.y + p.h - 0.001); r++) {
        // chạm tường: dừng lại; nếu đang bay thì giữ đà để vượt qua khi đã lên cao hơn tường
        if (this.solid(cR, r)) { p.x = cR - PW - 0.001; if (p.ground) p.vx = 0; this.blocked = 'wall'; break; }
      }
      // tự dừng trước hố sâu / bụi gai khi đang đứng trên mặt đất
      if (p.ground) {
        const probe = Math.floor(p.x + PW + 0.15), feet = Math.floor(p.y + p.h + 0.05);
        if (!this.floorBelow(probe, feet) || this.hazardAt(probe)) {
          p.x = Math.min(p.x, probe - PW - 0.15); p.vx = 0; this.blocked = this.hazardAt(probe) ? 'spike' : 'gap';
        }
      }
    }
    if (p.vx < 0) {
      const cL = Math.floor(p.x);
      for (let r = Math.floor(p.y); r <= Math.floor(p.y + p.h - 0.001); r++) if (this.solid(cL, r)) { p.x = cL + 1.001; p.vx = 0; break; }
    }
    // trục Y
    p.vy += G * dt; p.y += p.vy * dt;
    const c0 = Math.floor(p.x), c1 = Math.floor(p.x + PW - 0.001);
    p.ground = false;
    if (p.vy > 0) {
      const rB = Math.floor(p.y + p.h);
      if (this.solid(c0, rB) || this.solid(c1, rB)) { p.y = rB - p.h; p.vy = 0; p.ground = true; }
    } else if (p.vy < 0) {
      const rT = Math.floor(p.y);
      if (this.solid(c0, rT) || this.solid(c1, rT)) { p.y = rT + 1; p.vy = 0; }
    }
  }

  playerBox() { const p = this.pl; return { x: p.x, y: p.y, w: PW, h: p.h }; }

  hurt(c, fell = false) {
    const p = this.pl;
    if (!fell && p.inv > 0) return;
    this.hearts--; c.sfx.buzz(); c.fx.hurt();
    if (this.hearts <= 0) { this.done = true; return; }
    p.inv = 2;
    if (fell) { p.x = this.checkX; p.y = GROUND - STAND_H - 0.5; p.vx = 0; p.vy = 0; p.h = STAND_H; c.say('Ôi, rơi xuống hố rồi! Thử lại nào!'); }
    else { p.vy = -7; p.vx = -2; c.say('Ui da!'); }
  }

  updateObjects(dt, c) {
    const p = this.pl, box = this.playerBox(), T = this.T;
    const sx = x => (x - this.camX) * T;
    const overlap = (o, w, h) => box.x < o.x + w / 2 && box.x + box.w > o.x - w / 2 && box.y < o.y + h && box.y + box.h > o.y;
    for (const o of this.objs) {
      if (o.dead) continue;
      const near = o.x > this.camX - 3 && o.x < this.camX + this.viewCols + 3;
      if (o.type === 'fruit' || o.type === 'star' || o.type === 'heart') {
        if (overlap({ x: o.x, y: o.y - 0.4 }, 0.8, 0.8)) {
          o.dead = true;
          if (o.type === 'fruit') { this.fruitsGot++; this.score += 10; c.sfx.ding(); c.fx.text('+10', sx(o.x), o.y * T, '#fff', 34, 0.7); }
          if (o.type === 'star') { this.score += 50; c.sfx.good(); c.fx.burst(sx(o.x), o.y * T, '#ffd700', 24); c.fx.text('⭐ +50', sx(o.x), o.y * T, '#ffd700', 44); }
          if (o.type === 'heart') { if (this.hearts < 3) this.hearts++; else this.score += 30; c.sfx.good(); c.fx.text('❤️', sx(o.x), o.y * T, '#ff6b6b', 50); }
        }
      } else if (o.type === 'spike') {
        if (box.x < o.x + 0.85 && box.x + box.w > o.x + 0.15 && box.y + box.h > o.y + 0.5) this.hurt(c);
      } else if (o.type === 'snail' && near) {
        // ốc sên bò qua lại, quay đầu ở mép hố / tường
        const nx = o.x + o.dir * 0.8 * dt, front = Math.floor(nx + o.dir * o.w / 2);
        if (this.solid(front, GROUND - 1) || !this.solid(front, GROUND)) o.dir *= -1; else o.x = nx;
        if (overlap(o, o.w, o.h)) {
          if (!p.ground && box.y + box.h < o.y + o.h * 0.9) { // đang bay mà chạm từ phía trên → dậm (dễ cho bé)
            o.dead = true; p.vy = -9; this.score += 30; c.sfx.pop(); c.fx.burst(sx(o.x), o.y * T, '#c77dff', 20); c.fx.text('Dậm! +30', sx(o.x), o.y * T, '#fff', 40);
          } else this.hurt(c);
        }
      } else if (o.type === 'bat') {
        if (!o.active && o.x - p.x < 7.5) o.active = true;
        if (o.active) { o.x -= BAT_SPEED * dt; o.yy = o.y + Math.sin(c.t * 6 + o.x) * 0.08; }
        const by = o.yy ?? o.y;
        if (box.x < o.x + o.r && box.x + box.w > o.x - o.r && box.y < by + o.r && box.y + box.h > by - o.r) this.hurt(c);
        if (o.x < this.camX - 3) o.dead = true;
      } else if (o.type === 'check') {
        if (!o.on && p.x > o.x) { o.on = true; this.checkX = o.x; c.sfx.ding(); c.fx.text('🚩 Điểm lưu!', c.W / 2, c.H * 0.35, '#fff', 44); }
      } else if (o.type === 'goal') {
        if (p.x + PW > o.x && this.clearT <= 0) {
          o.dead = true; this.clearT = 3.2;
          this.score += 200 + this.hearts * 50;
          c.sfx.win(); c.fx.confetti(c.W, 120);
          c.say(this.li + 1 < LEVELS.length ? 'Qua màn rồi! Giỏi quá!' : 'Về đích rồi! Tuyệt vời!');
        }
      }
    }
  }

  updateShots(dt, c) {
    for (const s of this.shots) {
      s.x += s.vx * dt; s.life -= dt;
      if (this.solid(Math.floor(s.x), Math.floor(s.y))) s.life = 0;
      for (const o of this.objs) {
        if (o.dead || (o.type !== 'snail' && o.type !== 'bat')) continue;
        const oy = o.type === 'bat' ? (o.yy ?? o.y) : o.y + o.h / 2;
        if (Math.abs(s.x - o.x) < 0.6 && Math.abs(s.y - oy) < 0.7) {
          o.dead = true; s.life = 0; this.score += 20; c.sfx.pop();
          const T = this.T, px = (o.x - this.camX) * T, py = oy * T;
          c.fx.burst(px, py, '#ffd166', 20); c.fx.text('Trúng! +20', px, py, '#ffd166', 40);
        }
      }
    }
    this.shots = this.shots.filter(s => s.life > 0);
  }

  updatePrompt(c) {
    const p = this.pl, ahead = o => o.x - (p.x + PW);
    let prompt = null;
    const snail = this.objs.find(o => o.type === 'snail' && !o.dead && ahead(o) > -0.3 && ahead(o) < 4);
    if (this.batAhead) prompt = 'duck';
    else if (this.blocked === 'gap' || this.blocked === 'wall' || this.blocked === 'spike') prompt = 'jump';
    else if (snail) prompt = 'snail';
    else if (this.idleT > 2.5) prompt = 'run';
    this.prompt = prompt;
    const lines = { duck: 'Cúi xuống!', jump: 'Nhảy lên!', snail: 'Nhảy lên ốc sên, hoặc vung tay ném sao!', run: 'Chạy tại chỗ để đi tiếp nào!' };
    if (prompt && c.t - (this.lastSay[prompt] ?? -9) > 4) { this.lastSay[prompt] = c.t; c.say(lines[prompt]); }
  }

  // ---------- Vẽ ----------
  draw(g, c) {
    const { W, H } = c, T = this.T || H / ROWS, th = this.theme, cam = this.camX;
    // trời + đồi xa (parallax)
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) emoji(g, '☁️', ((i * 420 - cam * T * 0.15) % (W + 400) + W + 400) % (W + 400) - 200, H * (0.12 + (i % 2) * 0.1), 90);
    const hills = (k, color, amp, base) => {
      g.fillStyle = color; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 20) g.lineTo(x, H * base - Math.sin((x + cam * T * k) / 180) * amp - Math.sin((x + cam * T * k) / 77) * amp * 0.3);
      g.lineTo(W, H); g.fill();
    };
    hills(0.2, th.hill, H * 0.06, 0.62); hills(0.4, th.hill2, H * 0.05, 0.72);
    // trang trí
    const c0 = Math.floor(cam) - 1, c1 = Math.ceil(cam + W / T) + 1;
    for (let col = c0; col <= c1; col++) {
      if (col % 7 === 3 && this.solid(col, GROUND) && !this.solid(col, GROUND - 1)) emoji(g, th.decor[(col >> 3) % 3], (col + 0.5 - cam) * T, (GROUND - 0.55) * T, T * 1.1);
    }
    // ô gạch
    for (let r = 0; r < ROWS; r++) for (let col = c0; col <= c1; col++) {
      const t = this.grid[r][col]; if (!t) continue;
      const x = (col - cam) * T, y = r * T;
      if (t === 'G') {
        g.fillStyle = r === GROUND ? th.soil : th.soil2; g.fillRect(x, y, T + 1, T + 1);
        if (r === GROUND) { g.fillStyle = th.grass; g.fillRect(x, y, T + 1, T * 0.28); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + T * 0.2, y + T * 0.55, T * 0.12, T * 0.12); }
      } else if (t === 'B') {
        g.fillStyle = '#c68642'; g.fillRect(x + 1, y + 1, T - 2, T - 2);
        g.strokeStyle = '#7a4a1e'; g.lineWidth = Math.max(2, T * 0.06); g.strokeRect(x + 3, y + 3, T - 6, T - 6);
        g.beginPath(); g.moveTo(x + 4, y + 4); g.lineTo(x + T - 4, y + T - 4); g.moveTo(x + T - 4, y + 4); g.lineTo(x + 4, y + T - 4); g.stroke();
      } else if (t === 'P') {
        roundRect(g, x + 1, y + T * 0.05, T - 2, T * 0.9, T * 0.2); g.fillStyle = '#8d99ae'; g.fill();
        g.fillStyle = th.grass; g.fillRect(x + 2, y + T * 0.05, T - 4, T * 0.22);
      }
    }
    // vật thể
    for (const o of this.objs) {
      if (o.dead || o.x < cam - 2 || o.x > cam + W / T + 2) continue;
      const x = (o.x - cam) * T;
      if (o.type === 'fruit') emoji(g, FRUITS[o.k % FRUITS.length], x, (o.y - 0.4) * T + Math.sin(c.t * 4 + o.k) * T * 0.06, T * 0.6);
      else if (o.type === 'star') { g.shadowColor = '#ffd700'; g.shadowBlur = 20; emoji(g, '⭐', x, (o.y - 0.4) * T, T * 0.8); g.shadowBlur = 0; }
      else if (o.type === 'heart') emoji(g, '❤️', x, (o.y - 0.4) * T + Math.sin(c.t * 3) * T * 0.08, T * 0.6);
      else if (o.type === 'spike') {
        g.fillStyle = '#6c757d';
        for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + T * (k / 3), (o.y + 1) * T); g.lineTo(x + T * (k / 3 + 1 / 6), (o.y + 0.45) * T); g.lineTo(x + T * ((k + 1) / 3), (o.y + 1) * T); g.fill(); }
        emoji(g, '🌵', x + T / 2, (o.y + 0.55) * T, T * 0.45);
      } else if (o.type === 'snail') emoji(g, '🐌', x, (o.y + o.h / 2) * T, T * 0.85, o.dir > 0);
      else if (o.type === 'bat') emoji(g, '🦇', x, (o.yy ?? o.y) * T, T * (0.75 + Math.abs(Math.sin(c.t * 14)) * 0.15));
      else if (o.type === 'check') {
        g.fillStyle = '#555'; g.fillRect(x - 3, (GROUND - 2.2) * T, 6, 2.2 * T);
        emoji(g, o.on ? '🚩' : '🏳️', x + T * 0.3, (GROUND - 2) * T, T * 0.7);
      } else if (o.type === 'goal') drawGoal(g, x, GROUND * T, T, c.t);
    }
    for (const s of this.shots) { g.save(); g.translate((s.x - cam) * T, s.y * T); g.rotate(c.t * 12); emoji(g, '✨', 0, 0, T * 0.6); g.restore(); }

    // Cáo Nhỏ
    const p = this.pl;
    if (!(p.inv > 0 && Math.floor(c.t * 10) % 2 === 0)) drawFox(g, (p.x + PW / 2 - cam) * T, (p.y + p.h) * T, T, { phase: p.phase, duck: p.h < STAND_H, air: !p.ground, run: p.vx > 0.3 });

    // gợi ý hành động
    const fs = Math.min(64, W * 0.05);
    const P = { jump: ['NHẢY! 🦘', '#ffd166'], duck: ['CÚI XUỐNG! ⬇️', '#4cc9f0'], snail: ['Dậm ốc sên hoặc vung tay ném ✨', '#fff'], run: ['Chạy tại chỗ để đi tiếp! 🏃', '#fff'] }[this.prompt];
    if (P && this.clearT <= 0) outlineText(g, P[0], W / 2, c.top + fs * 0.7, P[0].length > 16 ? fs * 0.6 : fs * (1 + Math.sin(c.t * 12) * 0.05), P[1]);
    // thanh tiến độ màn
    const prog = Math.min(1, p.x / (this.cols - 12));
    roundRect(g, W * 0.3, H - 22, W * 0.4, 12, 6); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill();
    roundRect(g, W * 0.3, H - 22, Math.max(12, W * 0.4 * prog), 12, 6); g.fillStyle = '#ffd166'; g.fill();
    emoji(g, '🦊', W * 0.3 + W * 0.4 * prog, H - 16, 26); emoji(g, '🏁', W * 0.7 + 16, H - 18, 24);

    if (this.intro > 0) outlineText(g, `Màn ${this.li + 1}: ${LEVELS[this.li].name}`, W / 2, H * 0.4, Math.min(72, W * 0.06), '#fff');
    if (this.clearT > 0) outlineText(g, this.li + 1 < LEVELS.length ? `🎉 Qua màn ${this.li + 1}!` : '🏆 Về đích!', W / 2, H * 0.4, Math.min(80, W * 0.07), '#ffd166');
  }
}

function drawGoal(g, x, groundY, T, t) {
  const cols = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'];
  cols.forEach((col, i) => {
    g.beginPath(); g.arc(x + T, groundY, T * (2.4 - i * 0.28), Math.PI, 0);
    g.lineWidth = T * 0.26; g.strokeStyle = col; g.stroke();
  });
  emoji(g, '🏁', x + T, groundY - T * 2.9 + Math.sin(t * 3) * 4, T * 0.9);
}

/** Nhân vật Cáo Nhỏ (vẽ bằng hình học, chân chạm đất tại (cx, by)). */
function drawFox(g, cx, by, T, s) {
  const h = (s.duck ? DUCK_H : STAND_H) * T;
  const swing = s.run && !s.air ? Math.sin(s.phase * Math.PI) : s.air ? 0.6 : 0;
  g.save(); g.lineCap = 'round';
  // đuôi
  g.fillStyle = '#ff8c42';
  g.beginPath(); g.ellipse(cx - T * 0.42, by - h * 0.42, T * 0.32, T * 0.16, -0.6 + swing * 0.15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx - T * 0.66, by - h * 0.58, T * 0.1, T * 0.08, -0.6, 0, Math.PI * 2); g.fill();
  // chân
  g.strokeStyle = '#d9622b'; g.lineWidth = T * 0.12;
  const legY = by - h * 0.22;
  g.beginPath(); g.moveTo(cx - T * 0.1, legY); g.lineTo(cx - T * 0.1 + swing * T * 0.18, by - 2); g.stroke();
  g.beginPath(); g.moveTo(cx + T * 0.12, legY); g.lineTo(cx + T * 0.12 - swing * T * 0.18, by - 2); g.stroke();
  // thân
  g.fillStyle = '#ff8c42'; g.beginPath(); g.ellipse(cx, by - h * 0.4, T * 0.3, h * 0.24, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff3e0'; g.beginPath(); g.ellipse(cx + T * 0.08, by - h * 0.37, T * 0.15, h * 0.16, 0, 0, Math.PI * 2); g.fill();
  // khăn quàng xanh
  g.fillStyle = '#3a86ff'; roundRect(g, cx - T * 0.22, by - h * 0.62, T * 0.44, T * 0.1, T * 0.05); g.fill();
  // đầu
  const hy = by - h * 0.62 - T * 0.24;
  g.fillStyle = '#ff8c42';
  for (const ex of [-0.16, 0.12]) { g.beginPath(); g.moveTo(cx + T * (ex - 0.08), hy - T * 0.12); g.lineTo(cx + T * (ex + 0.02), hy - T * 0.42); g.lineTo(cx + T * (ex + 0.12), hy - T * 0.12); g.fill(); }
  g.beginPath(); g.arc(cx, hy, T * 0.26, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff3e0'; g.beginPath(); g.ellipse(cx + T * 0.16, hy + T * 0.06, T * 0.14, T * 0.1, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#222'; g.beginPath(); g.arc(cx + T * 0.29, hy + T * 0.03, T * 0.04, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx + T * 0.08, hy - T * 0.05, T * 0.045, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + T * 0.095, hy - T * 0.065, T * 0.015, 0, Math.PI * 2); g.fill();
  g.restore();
}
