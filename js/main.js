// Khung game: camera → nhận dạng tư thế → menu (chọn bằng tay) → trò chơi → kết quả.
import { createLandmarker, Pose, BONES, LM } from './pose.js';
import { BodyTracker } from './body.js';
import { Sim } from './sim.js';
import { initAudio, Sfx, Music, say } from './audio.js';
import { FX, outlineText, emoji, panel, roundRect, FONT } from './fx.js';
import { DwellButton, drawCursor } from './ui.js';
import GAMES from './games/index.js';

const canvas = document.getElementById('stage');
const g = canvas.getContext('2d');
const video = document.getElementById('video');
const overlay = document.getElementById('overlay');
const statusEl = document.getElementById('status');

const app = {
  W: 0, H: 0, t: 0, state: 'start', mode: null,
  pose: new Pose(), body: new BodyTracker(), fx: new FX(), sim: null,
  landmarker: null, showSkeleton: true,
  game: null, meta: null, introT: 0, readyT: 0, countdown: 0, result: null,
  mouse: null, buttons: [],
};
window.__app = app; // tiện gỡ lỗi

// ---------- Khởi động ----------
function setStatus(s) { statusEl.textContent = s; }

async function start(mode) {
  initAudio();
  document.querySelectorAll('#overlay button').forEach(b => { b.disabled = true; });
  try {
    if (mode === 'camera') {
      setStatus('Đang mở camera…');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      video.srcObject = stream; await video.play();
      setStatus('Đang nạp bộ nhận dạng cơ thể… (lần đầu có thể mất vài giây)');
      app.landmarker = await createLandmarker(setStatus);
    } else {
      app.sim = new Sim(canvas);
    }
    app.mode = mode;
    overlay.classList.add('hidden');
    document.getElementById('help-sim').classList.toggle('hidden', mode !== 'sim');
    goMenu();
  } catch (e) {
    console.error(e);
    setStatus(mode === 'camera'
      ? `Không mở được camera hoặc bộ nhận dạng (${e.name || ''} ${e.message || e}). Hãy cho phép quyền camera, hoặc thử "Chế độ thử".`
      : `Lỗi: ${e.message || e}`);
    document.querySelectorAll('#overlay button').forEach(b => { b.disabled = false; });
  }
}
document.getElementById('btn-camera').onclick = () => start('camera');
document.getElementById('btn-sim').onclick = () => start('sim');

// ---------- Bố cục ----------
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  app.W = innerWidth; app.H = innerHeight;
  canvas.width = app.W * dpr; canvas.height = app.H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  layout();
}
addEventListener('resize', resize);

function videoRect() {
  const vw = app.mode === 'camera' ? video.videoWidth || 1280 : 1280;
  const vh = app.mode === 'camera' ? video.videoHeight || 720 : 720;
  const portrait = app.H > app.W;
  const s = portrait ? Math.min(app.W / vw, app.H / vh) * 1.0 : Math.max(app.W / vw, app.H / vh);
  const w = vw * s, h = vh * s;
  return { x: (app.W - w) / 2, y: (app.H - h) / 2, w, h };
}

function best(id) { return +(localStorage.getItem('kidmove_best_' + id) || 0); }

const settingBtns = {
  sound: new DwellButton({ label: '', icon: '🔊', color: '#264653', action: () => { Sfx.settings.sound = !Sfx.settings.sound; settingBtns.sound.icon = Sfx.settings.sound ? '🔊' : '🔇'; } }),
  voice: new DwellButton({ label: '', icon: '🗣️', color: '#264653', action: () => { Sfx.settings.voice = !Sfx.settings.voice; settingBtns.voice.icon = Sfx.settings.voice ? '🗣️' : '🤐'; } }),
  skel: new DwellButton({ label: '', icon: '🦴', color: '#264653', action: () => { app.showSkeleton = !app.showSkeleton; } }),
};
const backBtn = new DwellButton({ label: 'Menu', icon: '🏠', color: '#6c757d', dwell: 2.5, action: () => goMenu() });

function layout() {
  const { W, H } = app;
  if (app.state === 'menu') {
    // Thẻ trò chơi xếp 2 bên, chừa khoảng giữa cho người chơi đứng (tay để xuôi không chọn nhầm)
    const colW = Math.min(W * 0.3, 340), gap = Math.max(10, H * 0.018);
    const top = H * 0.17, rows = 4, cardH = Math.min((H * 0.95 - top - gap * (rows - 1)) / rows, colW * 0.75);
    const pad = W * 0.025;
    app.buttons = GAMES.map((m, i) => {
      const left = i < 4, r = left ? i : i - 4;
      const b = new DwellButton({ label: m.title, icon: m.icon, color: m.color, sub: best(m.id) ? `🏆 ${best(m.id)}` : m.sub, action: () => goIntro(m) });
      return b.set(left ? pad : W - pad - colW, top + r * (cardH + gap), colW, cardH);
    });
    const s = Math.min(64, H * 0.08);
    Object.values(settingBtns).forEach((b, i) => { b.set(W - pad - colW + i * (s + 10), H * 0.95 - s, s, s); b.dwell = 1.5; app.buttons.push(b); });
  } else if (app.state === 'intro') {
    const bw = Math.min(W * 0.2, 240), bh = Math.min(90, H * 0.12);
    app.buttons = [
      new DwellButton({ label: 'Quay lại', icon: '⬅️', color: '#6c757d', action: () => goMenu() }).set(W * 0.03, H * 0.45, bw, bh),
      new DwellButton({ label: 'Bắt đầu', icon: '▶️', color: '#2a9d8f', action: () => beginCountdown() }).set(W * 0.97 - bw, H * 0.45, bw, bh),
    ];
  } else if (app.state === 'result') {
    const bw = Math.min(W * 0.22, 260), bh = Math.min(100, H * 0.13);
    app.buttons = [
      new DwellButton({ label: 'Chơi lại', icon: '🔁', color: '#2a9d8f', action: () => goIntro(app.meta) }).set(W * 0.03, H * 0.42, bw, bh),
      new DwellButton({ label: 'Menu', icon: '🏠', color: '#4361ee', action: () => goMenu() }).set(W * 0.97 - bw, H * 0.42, bw, bh),
    ];
  } else if (app.state === 'play') {
    const s = Math.min(64, H * 0.08);
    app.buttons = [backBtn.set(16, 16, s * 2.4, s)];
  } else app.buttons = [];
}

// ---------- Chuyển cảnh ----------
function stopGame() { app.game?.stop?.(); Music.stop(); }
function goMenu() {
  stopGame(); app.game = null; app.state = 'menu'; app.fx.clear(); layout();
  say('Chọn một trò chơi bằng cách đưa tay vào ô và giữ yên nhé!');
}
function goIntro(meta) {
  stopGame(); app.meta = meta; app.state = 'intro'; app.introT = 0; app.readyT = 0; app.countdown = 0; app.fx.clear(); layout();
  Sfx.select(); say(meta.voice);
}
function beginCountdown() { if (app.countdown <= 0) { app.countdown = 3.99; app.lastCount = 4; } }
function startPlay() {
  app.body.reset(); app.game = app.meta.create(); app.state = 'play'; app.fx.clear(); layout();
  Sfx.go(); app.fx.text('BẮT ĐẦU!', app.W / 2, app.H / 2, '#ffd166', 90, 1);
}
function finish() {
  const gm = app.game, m = app.meta;
  stopGame();
  const score = Math.round(gm.score), stars = gm.stars();
  const prev = best(m.id), isBest = score > prev;
  if (isBest) localStorage.setItem('kidmove_best_' + m.id, score);
  app.result = { score, stars, isBest, prev };
  app.state = 'result'; layout();
  Sfx.win(); app.fx.confetti(app.W, stars * 60 + 40);
  say(stars >= 3 ? 'Xuất sắc! Ba ngôi sao!' : stars >= 2 ? 'Giỏi lắm! Hai ngôi sao!' : stars >= 1 ? 'Tốt lắm! Cố thêm chút nữa nhé!' : 'Cố gắng lần sau nhé!');
}

// ---------- Chuột / bàn phím ----------
canvas.addEventListener('mousemove', e => { app.mouse = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('mouseleave', () => { app.mouse = null; });
canvas.addEventListener('click', e => {
  initAudio();
  const p = { x: e.clientX, y: e.clientY };
  const b = app.buttons.find(b => b.contains(p));
  if (b) { Sfx.select(); b.action(); }
});
addEventListener('keydown', e => {
  if (e.key === 'Escape' && app.state !== 'start') goMenu();
  if (e.key.toLowerCase() === 'k') app.showSkeleton = !app.showSkeleton;
});

// ---------- Vòng lặp ----------
let last = performance.now(), lastVideoTime = -1, lastDetect = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; app.t += dt;
  const rect = videoRect();

  // 1) Lấy tư thế
  let fresh = false, raw = null, pdt = dt;
  if (app.mode === 'camera' && app.landmarker && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try { raw = app.landmarker.detectForVideo(video, now).landmarks?.[0] || null; } catch (e) { console.warn(e); }
    pdt = Math.min(0.2, (now - lastDetect) / 1000); lastDetect = now; fresh = true;
  } else if (app.mode === 'sim') { raw = app.sim.landmarks(app.t, rect); fresh = true; }
  if (fresh) { app.pose.update(raw, rect, pdt, app.W, app.H); app.body.update(app.pose, pdt, app.t); }
  else app.body.events = [];

  const ctx = { W: app.W, H: app.H, top: 16 + Math.min(64, app.H * 0.08) + 12, t: app.t, pose: app.pose, body: app.body, fx: app.fx, sfx: Sfx, say };
  const cursors = app.pose.ok ? app.pose.hands(0.5) : [];

  // 2) Cập nhật
  for (const b of app.buttons) if (b.update(dt, cursors, app.mouse)) { Sfx.select(); b.action(); break; }
  if (app.state === 'intro') updateIntro(dt);
  if (app.state === 'play') { app.game.update(dt, ctx); if (app.game?.done) finish(); }
  app.fx.update(dt);

  // 3) Vẽ
  const sh = app.fx.shake > 0 ? (Math.random() - 0.5) * 18 * app.fx.shake / 0.35 : 0;
  g.save(); g.translate(sh, sh * 0.6);
  drawBackground(rect);
  if (app.pose.ok && (app.showSkeleton || app.state !== 'play')) drawSkeleton();
  if (app.state === 'menu') drawMenu();
  if (app.state === 'intro') drawIntro();
  if (app.state === 'play') { app.game.draw(g, ctx); drawHud(); }
  if (app.state === 'result') drawResult();
  for (const b of app.buttons) b.draw(g, app.t);
  if (app.state !== 'play' && app.state !== 'start') for (const c of cursors) drawCursor(g, c, Math.max(0, ...app.buttons.filter(b => b.contains(c)).map(b => b.progress)), app.t);
  app.fx.draw(g, app.W, app.H);
  if (app.mode && !app.pose.ok && app.state !== 'start') outlineText(g, '👀 Chưa thấy bạn đâu cả — hãy đứng trước camera nhé!', app.W / 2, app.H * 0.55, Math.min(40, app.W * 0.035), '#ffd166');
  g.restore();
  requestAnimationFrame(frame);
}

function updateIntro(dt) {
  app.introT += dt;
  const m = app.meta;
  const ready = m.needsFullBody ? app.pose.fullBodyVisible() : app.pose.upperBodyVisible();
  app.readyT = ready ? app.readyT + dt : 0;
  if (app.readyT > 1.2 && app.introT > 2.5) beginCountdown();
  if (app.countdown > 0) {
    app.countdown -= dt;
    const n = Math.ceil(app.countdown);
    if (n !== app.lastCount && n > 0) { app.lastCount = n; Sfx.count(); }
    if (app.countdown <= 0) startPlay();
  }
}

// ---------- Vẽ ----------
function drawBackground(rect) {
  const { W, H } = app;
  if (app.mode === 'camera' && video.readyState >= 2) {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.save(); g.translate(rect.x + rect.w, rect.y); g.scale(-1, 1);
    g.drawImage(video, 0, 0, rect.w, rect.h); g.restore();
    g.fillStyle = app.state === 'play' ? 'rgba(10,10,40,0.18)' : 'rgba(10,10,40,0.45)'; g.fillRect(0, 0, W, H);
  } else {
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#4cc9f0'); grd.addColorStop(0.7, '#a0e7ff'); grd.addColorStop(1, '#8ecf6a');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) emoji(g, '☁️', ((app.t * 20 + i * 400) % (W + 300)) - 150, H * (0.08 + (i % 3) * 0.1), 80 + (i % 2) * 30);
  }
}

function drawSkeleton() {
  const P = app.pose;
  g.save(); g.lineCap = 'round';
  const cols = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'];
  BONES.forEach(([a, b], i) => {
    if (!P.vis(a, 0.4) || !P.vis(b, 0.4)) return;
    g.strokeStyle = cols[i % cols.length]; g.lineWidth = Math.max(6, P.scale * 0.07);
    g.beginPath(); g.moveTo(P.p(a).x, P.p(a).y); g.lineTo(P.p(b).x, P.p(b).y); g.stroke();
  });
  for (const i of [LM.L_WR, LM.R_WR]) if (P.vis(i, 0.4)) {
    g.beginPath(); g.arc(P.p(i).x, P.p(i).y, Math.max(10, P.scale * 0.1), 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  }
  for (const i of [LM.L_AN, LM.R_AN]) if (P.vis(i, 0.4)) {
    g.beginPath(); g.arc(P.p(i).x, P.p(i).y, Math.max(8, P.scale * 0.08), 0, Math.PI * 2); g.fillStyle = '#ffd166'; g.fill();
  }
  if (P.vis(LM.NOSE, 0.4)) {
    g.beginPath(); g.arc(P.p(LM.NOSE).x, P.p(LM.NOSE).y, P.scale * 0.28, 0, Math.PI * 2);
    g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.stroke();
  }
  g.restore();
}

function drawMenu() {
  const { W, H } = app;
  outlineText(g, '🤸 Bé Vận Động Vui 🤸', W / 2, H * 0.07, Math.min(64, W * 0.05), '#ffd166');
  g.font = `700 ${Math.round(Math.min(26, W * 0.022))}px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'center';
  g.fillText('Đưa bàn tay vào một trò chơi và giữ yên để chọn ✋', W / 2, H * 0.125);
}

function drawIntro() {
  const { W, H } = app, m = app.meta;
  const pw = Math.min(W * 0.5, 640), ph = Math.min(H * 0.62, 460), px = (W - pw) / 2, py = H * 0.06;
  panel(g, px, py, pw, ph, 28, 'rgba(20,20,60,0.72)');
  emoji(g, m.icon, W / 2, py + ph * 0.15, ph * 0.17);
  outlineText(g, m.title, W / 2, py + ph * 0.32, Math.min(52, pw * 0.08), '#ffd166');
  g.font = `700 ${Math.round(Math.min(26, pw * 0.042))}px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  m.howTo.forEach((line, i) => g.fillText(line, W / 2, py + ph * (0.48 + i * 0.12)));
  const b = best(m.id);
  if (b) { g.fillStyle = '#ffd166'; g.fillText(`🏆 Kỷ lục: ${b}`, W / 2, py + ph * 0.88); }

  if (app.countdown > 0) {
    const n = Math.ceil(app.countdown), k = app.countdown % 1;
    outlineText(g, String(n), W / 2, H * 0.8, 140 * (1 + k * 0.4), '#ffd166');
  } else {
    const ready = m.needsFullBody ? app.pose.fullBodyVisible() : app.pose.upperBodyVisible();
    const msg = ready ? '✅ Tuyệt! Đứng yên chuẩn bị nào…'
      : m.needsFullBody ? '🚶 Lùi lại một chút để camera thấy cả người (từ đầu đến chân)' : '🙋 Đứng trước camera để thấy đầu và vai nhé';
    outlineText(g, msg, W / 2, H * 0.78, Math.min(34, W * 0.03), ready ? '#06d6a0' : '#fff');
    if (!ready && m.needsFullBody) drawGuide();
  }
}

function drawGuide() {
  const { W, H } = app;
  const h = H * 0.8, w = h * 0.32, x = W / 2, y = H * 0.1;
  g.save(); g.setLineDash([14, 12]); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,0.55)';
  roundRect(g, x - w / 2, y, w, h, 40); g.stroke(); g.restore();
}

function drawHud() {
  const { W, H } = app, h = app.game.hud();
  const fs = Math.min(40, W * 0.035);
  const s = Math.min(64, H * 0.08);
  let x = 16 + s * 2.4 + 20;
  panel(g, x, 16, fs * 6, s, 16);
  outlineText(g, `⭐ ${Math.round(h.score)}`, x + fs * 3, 16 + s / 2, fs, '#ffd166');
  x += fs * 6 + 14;
  if (h.time != null) {
    panel(g, x, 16, fs * 4.4, s, 16);
    outlineText(g, `⏱ ${Math.max(0, Math.ceil(h.time))}`, x + fs * 2.2, 16 + s / 2, fs, h.time < 10 ? '#ff6b6b' : '#fff');
    x += fs * 4.4 + 14;
  }
  if (h.lives != null) {
    panel(g, x, 16, fs * 4.6, s, 16);
    for (let i = 0; i < h.maxLives; i++) emoji(g, i < h.lives ? '❤️' : '🤍', x + fs * (0.9 + i * 1.4), 16 + s / 2, fs * 1.1);
    x += fs * 4.6 + 14;
  }
  if (h.label) { panel(g, x, 16, fs * 5.6, s, 16); outlineText(g, h.label, x + fs * 2.8, 16 + s / 2, fs * 0.75, '#fff'); }
}

function drawResult() {
  const { W, H } = app, r = app.result, m = app.meta;
  const pw = Math.min(W * 0.48, 600), ph = Math.min(H * 0.7, 480), px = (W - pw) / 2, py = H * 0.12;
  panel(g, px, py, pw, ph, 30, 'rgba(20,20,60,0.78)');
  outlineText(g, m.icon + ' ' + m.title, W / 2, py + ph * 0.12, Math.min(40, pw * 0.065), '#fff');
  for (let i = 0; i < 3; i++) {
    const on = i < r.stars, bounce = on ? Math.sin(app.t * 5 + i) * 6 : 0;
    g.globalAlpha = on ? 1 : 0.3;
    emoji(g, '⭐', W / 2 + (i - 1) * ph * 0.22, py + ph * 0.34 + bounce - (i === 1 ? 14 : 0), ph * (i === 1 ? 0.2 : 0.16));
  }
  g.globalAlpha = 1;
  outlineText(g, `${r.score} điểm`, W / 2, py + ph * 0.58, Math.min(72, pw * 0.12), '#ffd166');
  const msg = r.stars >= 3 ? 'Xuất sắc! 🏆' : r.stars === 2 ? 'Giỏi lắm! 🎉' : r.stars === 1 ? 'Tốt lắm! 👍' : 'Cố lên lần sau nhé! 💪';
  outlineText(g, msg, W / 2, py + ph * 0.74, Math.min(40, pw * 0.065), '#fff');
  if (r.isBest) outlineText(g, '🎉 Kỷ lục mới!', W / 2, py + ph * 0.88, Math.min(34, pw * 0.055), '#06d6a0');
  else if (r.prev) outlineText(g, `Kỷ lục: ${r.prev}`, W / 2, py + ph * 0.88, Math.min(30, pw * 0.05), '#aaa');
}

resize();
requestAnimationFrame(frame);

// Tự khởi động chế độ thử qua URL: ?sim=1
if (new URLSearchParams(location.search).has('sim')) start('sim');
