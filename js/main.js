// Khung game: camera → nhận dạng tư thế (nhiều người) → menu (chọn bằng tay) → trò chơi → kết quả.
import { createLandmarker, BONES, LM } from './pose.js';
import { Players } from './players.js';
import { Sim } from './sim.js';
import { initAudio, unlockVoice, Sfx, Music, say } from './audio.js';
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
  players: new Players(), fx: new FX(), sim: null,
  landmarker: null, showSkeleton: true,
  game: null, meta: null, introT: 0, readyT: 0, countdown: 0, result: null,
  mouse: null, buttons: [],
};
window.__app = app; // tiện gỡ lỗi
const P1 = () => app.players.list[0];
const nPlayers = () => app.players.count;

// ---------- Khởi động ----------
function setStatus(s) { statusEl.textContent = s; }

async function start(mode) {
  initAudio(); unlockVoice(); // phải gọi ngay trong lần chạm đầu tiên (iPhone/iPad)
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

/** Vùng vẽ video: hiển thị TRỌN khung hình camera (không cắt mép) để không mất chân/tay ở rìa. */
function videoRect() {
  const vw = app.mode === 'camera' ? video.videoWidth || 1280 : 1280;
  const vh = app.mode === 'camera' ? video.videoHeight || 720 : 720;
  const s = Math.min(app.W / vw, app.H / vh);
  const w = vw * s, h = vh * s;
  return { x: (app.W - w) / 2, y: (app.H - h) / 2, w, h };
}

const bestKey = (id, n = nPlayers()) => `kidmove_best_${id}${n === 2 ? '_2p' : ''}`;
const best = (id, n) => +(localStorage.getItem(bestKey(id, n)) || 0);
const supports = (m, n = nPlayers()) => (m.players || [1]).includes(n);

const settingBtns = {
  sound: new DwellButton({ label: '', icon: '🔊', color: '#264653', action: () => { Sfx.settings.sound = !Sfx.settings.sound; settingBtns.sound.icon = Sfx.settings.sound ? '🔊' : '🔇'; } }),
  voice: new DwellButton({ label: '', icon: '🗣️', color: '#264653', action: () => { Sfx.settings.voice = !Sfx.settings.voice; settingBtns.voice.icon = Sfx.settings.voice ? '🗣️' : '🤐'; } }),
  skel: new DwellButton({ label: '', icon: '🦴', color: '#264653', action: () => { app.showSkeleton = !app.showSkeleton; } }),
};
const modeBtn = new DwellButton({ label: '1 người', icon: '👤', color: '#2a9d8f', dwell: 1.5, action: () => setPlayers(nPlayers() === 1 ? 2 : 1) });
const backBtn = new DwellButton({ label: 'Menu', icon: '🏠', color: '#6c757d', dwell: 2.5, action: () => goMenu() });

function setPlayers(n) {
  app.players.setCount(n);
  modeBtn.label = n === 2 ? '2 người' : '1 người'; modeBtn.icon = n === 2 ? '👥' : '👤'; modeBtn.color = n === 2 ? '#f77f00' : '#2a9d8f';
  layout();
  say(n === 2 ? 'Chế độ hai người! Một bạn đứng bên trái, một bạn đứng bên phải.' : 'Chế độ một người.');
}

function layout() {
  const { W, H } = app;
  const pad = W * 0.025;
  const two = nPlayers() === 2;
  if (app.state === 'menu') {
    const s = Math.min(64, H * 0.08);
    const card = (m, x, y, w, h) => new DwellButton({
      label: m.title, icon: m.icon, color: m.color, id: m.id,
      sub: best(m.id) ? `🏆 ${best(m.id)}` : two ? (m.sub2 || m.sub) : m.sub, action: () => goIntro(m),
    }).set(x, y, w, h);
    let x0, y0;
    if (!two) {
      // 1 người: thẻ xếp 2 bên, chừa khoảng giữa cho người chơi đứng (tay để xuôi không chọn nhầm)
      const colW = Math.min(W * 0.3, 340), gap = Math.max(10, H * 0.018);
      const top = H * 0.15 + s * 0.8 + 12, rows = 4, cardH = Math.min((H * 0.95 - top - gap * (rows - 1)) / rows, colW * 0.75);
      app.buttons = GAMES.map((m, i) => {
        const left = i < 4, r = left ? i : i - 4;
        return card(m, left ? pad : W - pad - colW, top + r * (cardH + gap), colW, cardH);
      });
      // nút chế độ + cài đặt: dải nhỏ phía trên giữa (tay buông xuôi không với tới)
      const sm = s * 0.8, total = 210 + 3 * (sm + 10);
      x0 = W / 2 - total / 2 + 220; y0 = H * 0.15;
      modeBtn.set(W / 2 - total / 2, y0, 210, sm);
      Object.values(settingBtns).forEach(b => { b.w = b.h = sm; });
    } else {
      // 2 người: hai bạn đứng hai bên → thẻ xếp thành hàng phía TRÊN, phải giơ tay mới chọn
      const list = GAMES.filter(m => supports(m)), gap = W * 0.015;
      const cw = (W - pad * 2 - gap * (list.length - 1)) / list.length, ch = Math.min(H * 0.26, cw * 0.8);
      app.buttons = list.map((m, i) => card(m, pad + i * (cw + gap), H * 0.16, cw, ch));
      x0 = W / 2 - (s * 3 + 20) / 2; y0 = H * 0.95 - s;
      modeBtn.set(W / 2 - 130, y0 - s - 12, 260, s);
    }
    app.buttons.push(modeBtn);
    const ss = two ? s : s * 0.8;
    Object.values(settingBtns).forEach((b, i) => { b.set(x0 + i * (ss + 10), y0, ss, ss); b.dwell = 1.5; app.buttons.push(b); });
  } else if (app.state === 'intro' || app.state === 'result') {
    // 1 người: nút ở hai bên ngang người; 2 người: nút ở hai góc trên (tay buông xuôi không chạm nhầm)
    const bw = Math.min(W * 0.2, 240), bh = Math.min(90, H * 0.12), y = two ? H * 0.06 : H * 0.44;
    const intro = app.state === 'intro';
    app.buttons = [
      new DwellButton(intro ? { label: 'Quay lại', icon: '⬅️', color: '#6c757d', action: () => goMenu() }
        : { label: 'Chơi lại', icon: '🔁', color: '#2a9d8f', action: () => goIntro(app.meta) }).set(W * 0.03, y, bw, bh),
      new DwellButton(intro ? { label: 'Bắt đầu', icon: '▶️', color: '#2a9d8f', action: () => beginCountdown() }
        : { label: 'Menu', icon: '🏠', color: '#4361ee', action: () => goMenu() }).set(W * 0.97 - bw, y, bw, bh),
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
  Sfx.select(); say(nPlayers() === 2 && meta.voice2 ? meta.voice2 : meta.voice);
}
function beginCountdown() { if (app.countdown <= 0) { app.countdown = 3.99; app.lastCount = 4; } }
function startPlay() {
  app.players.resetBodies(); app.game = app.meta.create(nPlayers()); app.state = 'play'; app.fx.clear(); layout();
  Sfx.go(); app.fx.text('BẮT ĐẦU!', app.W / 2, app.H / 2, '#ffd166', 90, 1);
}
function finish() {
  const gm = app.game, m = app.meta, n = nPlayers();
  stopGame();
  const score = Math.round(gm.score), stars = gm.stars();
  const prev = best(m.id), isBest = score > prev;
  if (isBest) localStorage.setItem(bestKey(m.id), score);
  const scores = n === 2 && !gm.coop ? gm.playerScores.map(Math.round) : null;
  const winner = scores ? (scores[0] === scores[1] ? -1 : scores[0] > scores[1] ? 0 : 1) : null;
  app.result = { score, stars, isBest, prev, scores, winner, coop: n === 2 && gm.coop, note: gm.resultNote?.() };
  app.state = 'result'; layout();
  Sfx.win(); app.fx.confetti(app.W, stars * 60 + 40);
  if (scores) say(winner < 0 ? 'Hoà rồi! Cả hai bạn đều giỏi!' : `${app.players.list[winner].name} thắng rồi!`);
  else say(stars >= 3 ? 'Xuất sắc! Ba ngôi sao!' : stars >= 2 ? 'Giỏi lắm! Hai ngôi sao!' : stars >= 1 ? 'Tốt lắm! Cố thêm chút nữa nhé!' : 'Cố gắng lần sau nhé!');
}

// ---------- Chuột / bàn phím ----------
canvas.addEventListener('mousemove', e => { app.mouse = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('mouseleave', () => { app.mouse = null; });
canvas.addEventListener('click', e => {
  initAudio(); unlockVoice();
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

  // 1) Lấy tư thế của tất cả mọi người trong khung hình, rồi chọn ra người chơi
  let fresh = false, dets = [], pdt = dt;
  if (app.mode === 'camera' && app.landmarker && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try { dets = app.landmarker.detectForVideo(video, now).landmarks || []; } catch (e) { console.warn(e); }
    pdt = Math.min(0.2, (now - lastDetect) / 1000); lastDetect = now; fresh = true;
  } else if (app.mode === 'sim') { dets = app.sim.detections(app.t, rect, nPlayers()); fresh = true; }
  if (fresh) app.players.update(dets, rect, pdt, app.W, app.H, app.t);
  else app.players.clearEvents();

  const act = app.players.active;
  const ctx = {
    W: app.W, H: app.H, top: 16 + Math.min(64, app.H * 0.08) + 12, t: app.t, n: nPlayers(),
    players: act, pose: P1().pose, body: P1().body, fx: app.fx, sfx: Sfx, say,
  };
  const cursors = act.flatMap(p => (p.pose.ok ? p.pose.hands(0.5) : []));

  // 2) Cập nhật
  for (const b of app.buttons) if (b.update(dt, cursors, app.mouse)) { Sfx.select(); b.action(); break; }
  if (app.state === 'intro') updateIntro(dt);
  if (app.state === 'play') { app.game.update(dt, ctx); if (app.game?.done) finish(); }
  app.fx.update(dt);

  // 3) Vẽ
  const sh = app.fx.shake > 0 ? (Math.random() - 0.5) * 18 * app.fx.shake / 0.35 : 0;
  g.save(); g.translate(sh, sh * 0.6);
  const full = app.state === 'play' && app.meta?.fullscreen; // game tự vẽ cả màn hình
  if (!full) drawBackground(rect);
  if (nPlayers() === 2 && app.state !== 'start') drawDivider();
  if (!full) for (const p of act) if (p.pose.ok && (app.showSkeleton || app.state !== 'play')) drawSkeleton(p);
  if (app.state === 'menu') drawMenu();
  if (app.state === 'intro') drawIntro();
  if (app.state === 'play') { app.game.draw(g, ctx); if (app.meta.pip) drawPip(rect, ctx.top); drawHud(); }
  if (app.state === 'result') drawResult();
  for (const b of app.buttons) b.draw(g, app.t);
  if (app.state !== 'play' && app.state !== 'start') for (const c of cursors) drawCursor(g, c, Math.max(0, ...app.buttons.filter(b => b.contains(c)).map(b => b.progress)), app.t);
  app.fx.draw(g, app.W, app.H);
  drawPresenceHints();
  g.restore();
  requestAnimationFrame(frame);
}

const readyOf = p => (app.meta.needsLegs ? p.pose.legsVisible() : p.pose.upperBodyVisible());

function updateIntro(dt) {
  app.introT += dt;
  const ready = app.players.active.every(readyOf);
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
    const grd = g.createLinearGradient(0, 0, W, 0);
    grd.addColorStop(0, '#1b1b3a'); grd.addColorStop(0.5, '#2b2d42'); grd.addColorStop(1, '#1b1b3a');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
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

/** Khung camera nhỏ ở góc phải (cho game vẽ toàn màn hình): bé vẫn thấy mình và khung xương. */
function drawPip(rect, top) {
  const pw = Math.min(app.W * 0.2, 260), k = pw / rect.w, ph = rect.h * k, px = app.W - pw - 16, py = top;
  g.save();
  roundRect(g, px, py, pw, ph, 14); g.clip();
  g.translate(px - rect.x * k, py - rect.y * k); g.scale(k, k);
  if (app.mode === 'camera' && video.readyState >= 2) {
    g.save(); g.translate(rect.x + rect.w, rect.y); g.scale(-1, 1); g.drawImage(video, 0, 0, rect.w, rect.h); g.restore();
  } else { g.fillStyle = '#2b2d42'; g.fillRect(rect.x, rect.y, rect.w, rect.h); }
  for (const p of app.players.active) if (p.pose.ok) drawSkeleton(p);
  g.restore();
  roundRect(g, px, py, pw, ph, 14); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
}

function drawDivider() {
  g.save(); g.setLineDash([18, 14]); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.beginPath(); g.moveTo(app.W / 2, app.H * 0.12); g.lineTo(app.W / 2, app.H); g.stroke(); g.restore();
}

function drawSkeleton(pl) {
  const P = pl.pose, two = nPlayers() === 2;
  g.save(); g.lineCap = 'round';
  const cols = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'];
  BONES.forEach(([a, b], i) => {
    if (!P.vis(a, 0.4) || !P.vis(b, 0.4)) return;
    g.strokeStyle = two ? pl.color : cols[i % cols.length]; g.lineWidth = Math.max(6, P.scale * 0.07);
    g.beginPath(); g.moveTo(P.p(a).x, P.p(a).y); g.lineTo(P.p(b).x, P.p(b).y); g.stroke();
  });
  for (const i of [LM.L_WR, LM.R_WR]) if (P.vis(i, 0.4)) {
    g.beginPath(); g.arc(P.p(i).x, P.p(i).y, Math.max(10, P.scale * 0.1), 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  }
  for (const i of [LM.L_AN, LM.R_AN]) if (P.vis(i, 0.4)) {
    g.beginPath(); g.arc(P.p(i).x, P.p(i).y, Math.max(8, P.scale * 0.08), 0, Math.PI * 2); g.fillStyle = '#ffd166'; g.fill();
  }
  if (P.vis(LM.NOSE, 0.4)) {
    const n = P.p(LM.NOSE);
    g.beginPath(); g.arc(n.x, n.y, P.scale * 0.28, 0, Math.PI * 2);
    g.lineWidth = 5; g.strokeStyle = two ? pl.color : 'rgba(255,255,255,0.8)'; g.stroke();
    if (two) emoji(g, pl.icon, n.x, n.y - P.scale * 0.45, Math.max(22, P.scale * 0.22));
  }
  g.restore();
}

function drawPresenceHints() {
  if (!app.mode || app.state === 'start') return;
  const { W, H } = app, fs = Math.min(36, W * 0.03);
  if (nPlayers() === 1) {
    if (!P1().pose.ok) outlineText(g, '👀 Chưa thấy bạn đâu cả — hãy đứng trước camera nhé!', W / 2, H * 0.55, fs, '#ffd166');
  } else {
    app.players.active.forEach((p, i) => {
      if (!p.pose.ok) outlineText(g, `${p.icon} ${p.name}: đứng ${i ? 'bên PHẢI' : 'bên TRÁI'}`, W * (i ? 0.75 : 0.25), H * 0.55, fs * 0.9, p.color);
    });
  }
}

function drawMenu() {
  const { W, H } = app;
  outlineText(g, '🤸 Bé Vận Động Vui 🤸', W / 2, H * 0.07, Math.min(64, W * 0.05), '#ffd166');
  g.font = `700 ${Math.round(Math.min(26, W * 0.022))}px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'center';
  g.fillText(nPlayers() === 2 ? '👥 2 người: mỗi bạn đứng một bên — GIƠ TAY lên thẻ để chọn ✋' : 'Đưa bàn tay vào một trò chơi và giữ yên để chọn ✋', W / 2, H * 0.125);
}

function drawIntro() {
  const { W, H } = app, m = app.meta, two = nPlayers() === 2;
  const pw = Math.min(W * 0.5, 640), ph = Math.min(H * 0.62, 460), px = (W - pw) / 2, py = H * 0.06;
  panel(g, px, py, pw, ph, 28, 'rgba(20,20,60,0.72)');
  emoji(g, m.icon, W / 2, py + ph * 0.15, ph * 0.17);
  outlineText(g, m.title + (two ? ' 👥' : ''), W / 2, py + ph * 0.32, Math.min(52, pw * 0.08), '#ffd166');
  g.font = `700 ${Math.round(Math.min(26, pw * 0.042))}px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  (two && m.howTo2 ? m.howTo2 : m.howTo).forEach((line, i) => g.fillText(line, W / 2, py + ph * (0.48 + i * 0.12)));
  const b = best(m.id);
  if (b) { g.fillStyle = '#ffd166'; g.fillText(`🏆 Kỷ lục: ${b}`, W / 2, py + ph * 0.88); }

  if (app.countdown > 0) {
    const n = Math.ceil(app.countdown), k = app.countdown % 1;
    outlineText(g, String(n), W / 2, H * 0.8, 140 * (1 + k * 0.4), '#ffd166');
    return;
  }
  const fs = Math.min(32, W * 0.028);
  const need = m.needsLegs ? 'thấy từ đầu tới đầu gối' : 'thấy đầu và vai';
  if (!two) {
    const ok = readyOf(P1());
    outlineText(g, ok ? '✅ Tuyệt! Đứng yên chuẩn bị nào…' : `🚶 Đứng sao cho camera ${need} nhé`, W / 2, H * 0.78, fs, ok ? '#06d6a0' : '#fff');
    if (!ok && m.needsLegs) drawGuide(W / 2);
    if (app.players.others > 0) outlineText(g, '🙋 Có bạn khác trong hình — máy sẽ theo dõi bạn đứng giữa', W / 2, H * 0.86, fs * 0.75, '#ffd166');
  } else {
    app.players.active.forEach((p, i) => {
      const ok = readyOf(p), x = W * (i ? 0.75 : 0.25);
      outlineText(g, ok ? `${p.icon} Sẵn sàng ✅` : `${p.icon} ${p.name}: ${need}`, x, H * 0.8, fs * 0.85, ok ? '#06d6a0' : p.color);
      if (!ok && m.needsLegs) drawGuide(x, 0.8);
    });
  }
}

function drawGuide(x, k = 1) {
  const { H } = app;
  const h = H * 0.6 * k, w = h * 0.4, y = H * 0.12;
  g.save(); g.setLineDash([14, 12]); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,0.55)';
  roundRect(g, x - w / 2, y, w, h, 40); g.stroke(); g.restore();
}

function hearts(x, y, fs, lives, max) {
  for (let i = 0; i < max; i++) emoji(g, i < lives ? '❤️' : '🤍', x + fs * (0.9 + i * 1.3), y, fs * 1.0);
}

function drawHud() {
  const { W, H } = app, h = app.game.hud();
  const fs = Math.min(38, W * 0.032), s = Math.min(64, H * 0.08), y = 16 + s / 2;
  let x = 16 + s * 2.4 + 20;
  if (h.players) {
    // 2 người: điểm mỗi bạn ở hai góc, thời gian ở giữa
    h.players.forEach((ps, i) => {
      const pl = app.players.list[i], w = fs * (ps.lives != null ? 7.6 : 4.6);
      const px = i ? W - 16 - w : x;
      panel(g, px, 16, w, s, 16, 'rgba(20,20,50,0.65)');
      roundRect(g, px, 16, w, s, 16); g.lineWidth = 4; g.strokeStyle = pl.color; g.stroke();
      outlineText(g, `${pl.icon} ${Math.round(ps.score)}`, px + fs * 2.1, y, fs, '#fff');
      if (ps.lives != null) hearts(px + fs * 3.6, y, fs * 0.8, ps.lives, ps.maxLives);
    });
    const mid = [h.time != null ? `⏱ ${Math.max(0, Math.ceil(h.time))}` : '', h.label || ''].filter(Boolean).join('  ·  ');
    if (mid) { const w = fs * 0.62 * mid.length + 30; panel(g, W / 2 - w / 2, 16, w, s, 16); outlineText(g, mid, W / 2, y, fs * 0.8, '#fff'); }
    return;
  }
  panel(g, x, 16, fs * 6, s, 16);
  outlineText(g, `⭐ ${Math.round(h.score)}`, x + fs * 3, y, fs, '#ffd166');
  x += fs * 6 + 14;
  if (h.time != null) {
    panel(g, x, 16, fs * 4.4, s, 16);
    outlineText(g, `⏱ ${Math.max(0, Math.ceil(h.time))}`, x + fs * 2.2, y, fs, h.time < 10 ? '#ff6b6b' : '#fff');
    x += fs * 4.4 + 14;
  }
  if (h.lives != null) {
    panel(g, x, 16, fs * 4.6, s, 16);
    hearts(x, y, fs * 1.05, h.lives, h.maxLives);
    x += fs * 4.6 + 14;
  }
  if (h.label) { panel(g, x, 16, fs * 5.6, s, 16); outlineText(g, h.label, x + fs * 2.8, y, fs * 0.75, '#fff'); }
}

function drawResult() {
  const { W, H } = app, r = app.result, m = app.meta;
  const pw = Math.min(W * 0.48, 600), ph = Math.min(H * 0.7, 480), px = (W - pw) / 2, py = H * 0.12;
  panel(g, px, py, pw, ph, 30, 'rgba(20,20,60,0.78)');
  outlineText(g, m.icon + ' ' + m.title, W / 2, py + ph * 0.12, Math.min(40, pw * 0.065), '#fff');

  if (r.scores) {
    // Đấu 2 người: hiện điểm từng bạn và vương miện cho người thắng
    r.scores.forEach((sc, i) => {
      const pl = app.players.list[i], cx = W / 2 + (i ? 1 : -1) * pw * 0.24;
      if (r.winner === i) emoji(g, '👑', cx, py + ph * 0.3 + Math.sin(app.t * 5) * 6, ph * 0.14);
      outlineText(g, pl.icon + ' ' + pl.name, cx, py + ph * 0.45, Math.min(32, pw * 0.05), pl.color);
      outlineText(g, String(sc), cx, py + ph * 0.6, Math.min(72, pw * 0.12), '#ffd166');
    });
    outlineText(g, r.winner < 0 ? 'Hoà! Cả hai đều giỏi! 🤝' : `${app.players.list[r.winner].name} thắng! 🎉`, W / 2, py + ph * 0.8, Math.min(40, pw * 0.065), '#fff');
    if (r.note) outlineText(g, r.note, W / 2, py + ph * 0.91, Math.min(26, pw * 0.045), '#ccc');
    return;
  }
  for (let i = 0; i < 3; i++) {
    const on = i < r.stars, bounce = on ? Math.sin(app.t * 5 + i) * 6 : 0;
    g.globalAlpha = on ? 1 : 0.3;
    emoji(g, '⭐', W / 2 + (i - 1) * ph * 0.22, py + ph * 0.34 + bounce - (i === 1 ? 14 : 0), ph * (i === 1 ? 0.2 : 0.16));
  }
  g.globalAlpha = 1;
  outlineText(g, `${r.score} điểm${r.coop ? ' (cả đội)' : ''}`, W / 2, py + ph * 0.58, Math.min(64, pw * 0.1), '#ffd166');
  const msg = r.note || (r.stars >= 3 ? 'Xuất sắc! 🏆' : r.stars === 2 ? 'Giỏi lắm! 🎉' : r.stars === 1 ? 'Tốt lắm! 👍' : 'Cố lên lần sau nhé! 💪');
  outlineText(g, msg, W / 2, py + ph * 0.74, Math.min(36, pw * 0.06), '#fff');
  if (r.isBest) outlineText(g, '🎉 Kỷ lục mới!', W / 2, py + ph * 0.88, Math.min(34, pw * 0.055), '#06d6a0');
  else if (r.prev) outlineText(g, `Kỷ lục: ${r.prev}`, W / 2, py + ph * 0.88, Math.min(30, pw * 0.05), '#aaa');
}

resize();
requestAnimationFrame(frame);

// Tự khởi động chế độ thử qua URL: ?sim=1 (thêm &p=2 để chơi 2 người)
const qs = new URLSearchParams(location.search);
if (qs.has('sim')) start('sim').then(() => { if (qs.get('p') === '2') setPlayers(2); });
