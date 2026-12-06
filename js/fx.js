// Hiệu ứng: hạt nổ, chữ bay, pháo giấy + các hàm vẽ tiện ích.

export const FONT = "'Nunito', 'Baloo 2', 'Segoe UI', system-ui, sans-serif";
export const EMOJI_FONT = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
const rand = (a, b) => a + Math.random() * (b - a);

export class FX {
  constructor() { this.parts = []; this.texts = []; this.shake = 0; this.flash = null; }
  clear() { this.parts = []; this.texts = []; this.shake = 0; this.flash = null; }

  burst(x, y, color = '#ffd166', n = 18, speed = 320) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = rand(0.3, 1) * speed;
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.5, 0.9), max: 0.9, r: rand(3, 8), color, g: 500 });
    }
  }
  confetti(W, n = 120) {
    const cols = ['#ff6b6b', '#ffd166', '#06d6a0', '#118ab2', '#ef476f', '#c77dff'];
    for (let i = 0; i < n; i++) {
      this.parts.push({ x: rand(0, W), y: rand(-200, -10), vx: rand(-60, 60), vy: rand(80, 260), life: rand(2, 4), max: 4,
        r: rand(4, 8), color: cols[i % cols.length], g: 60, rect: true, rot: rand(0, 6) });
    }
  }
  text(str, x, y, color = '#fff', size = 40, life = 1) {
    this.texts.push({ str, x, y, color, size, life, max: life });
  }
  hurt() { this.shake = 0.35; this.flash = { color: 'rgba(255,40,40,', t: 0.35 }; }
  good() { this.flash = { color: 'rgba(80,255,160,', t: 0.25 }; }

  update(dt) {
    for (const p of this.parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.rot != null) p.rot += dt * 6; }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 60 * dt; }
    this.texts = this.texts.filter(t => t.life > 0);
    this.shake = Math.max(0, this.shake - dt);
    if (this.flash) { this.flash.t -= dt; if (this.flash.t <= 0) this.flash = null; }
  }

  draw(g, W, H) {
    for (const p of this.parts) {
      g.globalAlpha = Math.min(1, p.life / 0.4);
      g.fillStyle = p.color;
      if (p.rect) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore(); }
      else { g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); }
    }
    g.globalAlpha = 1;
    for (const t of this.texts) {
      const k = t.life / t.max;
      g.globalAlpha = Math.min(1, k * 2);
      outlineText(g, t.str, t.x, t.y, t.size * (1 + (1 - k) * 0.3), t.color);
    }
    g.globalAlpha = 1;
    if (this.flash) {
      g.fillStyle = this.flash.color + (this.flash.t * 1.2).toFixed(2) + ')';
      g.fillRect(0, 0, W, H);
    }
  }
}

export function outlineText(g, str, x, y, size, color = '#fff', align = 'center', stroke = 'rgba(0,0,0,0.75)') {
  g.font = `900 ${Math.round(size)}px ${FONT}`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = Math.max(3, size * 0.16); g.strokeStyle = stroke;
  g.strokeText(str, x, y);
  g.fillStyle = color; g.fillText(str, x, y);
}

export function emoji(g, ch, x, y, size, flip = false) {
  g.save();
  g.font = `${Math.round(size)}px ${EMOJI_FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.translate(x, y); if (flip) g.scale(-1, 1);
  g.fillText(ch, 0, 0);
  g.restore();
}

export function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export function panel(g, x, y, w, h, r = 18, fill = 'rgba(20,20,50,0.6)') {
  roundRect(g, x, y, w, h, r); g.fillStyle = fill; g.fill();
}

export function bar(g, x, y, w, h, k, color, bg = 'rgba(255,255,255,0.25)') {
  roundRect(g, x, y, w, h, h / 2); g.fillStyle = bg; g.fill();
  if (k > 0) { roundRect(g, x, y, Math.max(h, w * Math.min(1, k)), h, h / 2); g.fillStyle = color; g.fill(); }
}
