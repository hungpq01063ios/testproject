// Nút bấm "giữ tay" (dwell): đưa tay vào nút và giữ yên để chọn — không cần chuột.
import { roundRect, outlineText, emoji, FONT } from './fx.js';

export class DwellButton {
  constructor({ label, icon = '', color = '#4361ee', action, dwell = 1.3, sub = '', id = null }) {
    Object.assign(this, { label, icon, color, action, dwell, sub, id });
    this.x = this.y = this.w = this.h = 0; this.progress = 0; this.hover = false; this.cool = 0;
  }
  set(x, y, w, h) { Object.assign(this, { x, y, w, h }); return this; }
  contains(p) { return p.x >= this.x && p.x <= this.x + this.w && p.y >= this.y && p.y <= this.y + this.h; }

  update(dt, cursors, mouse) {
    this.cool = Math.max(0, this.cool - dt);
    const handIn = cursors.some(c => this.contains(c));
    this.hover = handIn || (mouse && this.contains(mouse));
    if (handIn && this.cool <= 0) {
      this.progress += dt / this.dwell;
      if (this.progress >= 1) { this.progress = 0; this.cool = 1; return true; }
    } else this.progress = Math.max(0, this.progress - dt * 2);
    return false;
  }

  draw(g, t) {
    const { x, y, w, h } = this;
    const lift = this.hover ? 1.04 : 1;
    g.save();
    g.translate(x + w / 2, y + h / 2); g.scale(lift, lift); g.translate(-w / 2, -h / 2);
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 16; g.shadowOffsetY = 6;
    roundRect(g, 0, 0, w, h, Math.min(24, h * 0.2));
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, this.color); grd.addColorStop(1, shade(this.color, -35));
    g.fillStyle = grd; g.fill();
    g.shadowColor = 'transparent';
    g.lineWidth = this.hover ? 5 : 3; g.strokeStyle = this.hover ? '#fff' : 'rgba(255,255,255,0.6)'; g.stroke();

    // thanh tiến trình giữ tay
    if (this.progress > 0) {
      g.save(); roundRect(g, 0, 0, w, h, Math.min(24, h * 0.2)); g.clip();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, w * this.progress, h);
      g.restore();
    }
    const big = h > 90;
    if (this.icon) {
      const s = big ? Math.min(h * 0.42, w * 0.32) : h * 0.55;
      if (big) emoji(g, this.icon, w / 2, h * 0.36 + Math.sin(t * 3 + x) * 3, s);
      else emoji(g, this.icon, this.label ? h * 0.45 : w / 2, h / 2, s);
    }
    const fs = big ? Math.min(h * 0.16, w / Math.max(8, this.label.length) * 1.5) : Math.min(h * 0.38, w / Math.max(6, this.label.length) * 1.6);
    if (big) {
      outlineText(g, this.label, w / 2, h * 0.74, fs, '#fff');
      if (this.sub) { g.font = `700 ${Math.round(fs * 0.62)}px ${FONT}`; g.fillStyle = 'rgba(255,255,255,0.9)'; g.textAlign = 'center'; g.fillText(this.sub, w / 2, h * 0.89); }
    } else outlineText(g, this.label, this.icon ? (w + h * 0.8) / 2 : w / 2, h / 2, fs, '#fff');
    g.restore();
  }
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = s => Math.max(0, Math.min(255, ((n >> s) & 255) + amt));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

/** Vẽ con trỏ bàn tay kèm vòng tiến trình. */
export function drawCursor(g, p, progress, t) {
  g.save();
  g.beginPath(); g.arc(p.x, p.y, 22 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill();
  g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
  if (progress > 0) {
    g.beginPath(); g.arc(p.x, p.y, 30, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    g.lineWidth = 8; g.strokeStyle = '#ffd166'; g.lineCap = 'round'; g.stroke();
  }
  g.restore();
}
