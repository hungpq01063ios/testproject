// Theo dõi chuyển động toàn thân: nhảy, ngồi xổm, co chân, mức độ vận động.
import { LM } from './pose.js';

const JUMP_UP = 0.15;   // hông cao hơn mốc bao nhiêu (theo chiều dài thân) thì tính là đang bay
const JUMP_DOWN = 0.06; // hạ xuống dưới mức này thì tính là đã tiếp đất
const DUCK = 0.33;      // mũi thấp hơn mốc bao nhiêu thì tính là cúi/ngồi
const FOOT_UP = 0.22;   // chênh lệch độ cao 2 cổ chân để coi là đang co 1 chân

export class BodyTracker {
  constructor() { this.reset(); }

  reset() {
    this.baseHip = null; this.baseNose = null;
    this.state = 'ground'; this.airStart = 0; this.offT = 0;
    this.height = 0; this.duck = 0; this.footDiff = 0; this.raisedSide = 0;
    this.energy = 0; this.events = [];
    this.lastAirT = -9; this.lastDuckT = -9;
    this.airMaxFoot = 0; this.preFoot = []; // lịch sử co chân trước khi bật nhảy
    this.lastHop = null;
  }

  /** Gọi mỗi khi có khung nhận dạng mới. */
  update(pose, dt, t) {
    this.events = [];
    if (!pose.ok) { this.energy *= 0.9; return; }
    const s = pose.scale;
    const hy = pose.hipMid.y, ny = pose.p(LM.NOSE).y;
    if (this.baseHip == null) { this.baseHip = hy; this.baseNose = ny; }

    this.height = (this.baseHip - hy) / s;   // + = cao hơn bình thường
    this.duck = (ny - this.baseNose) / s;    // + = thấp hơn bình thường

    // Co chân: so cổ chân (hoặc đầu gối nếu không thấy cổ chân)
    let diff = 0;
    if (pose.vis(LM.L_AN, 0.4) && pose.vis(LM.R_AN, 0.4)) diff = (pose.p(LM.R_AN).y - pose.p(LM.L_AN).y) / s;
    else if (pose.vis(LM.L_KN, 0.4) && pose.vis(LM.R_KN, 0.4)) diff = 1.4 * (pose.p(LM.R_KN).y - pose.p(LM.L_KN).y) / s;
    this.footDiff = Math.abs(diff);
    this.raisedSide = this.footDiff > FOOT_UP ? (diff > 0 ? -1 : 1) : 0; // -1: chân trái (bên trái màn hình) đang co

    this.preFoot.push({ t, d: this.footDiff });
    while (this.preFoot.length && t - this.preFoot[0].t > 0.5) this.preFoot.shift();

    // Trạng thái nhảy
    if (this.state === 'ground' && this.height > JUMP_UP && this.duck < 0) {
      this.state = 'air'; this.airStart = t;
      this.airMaxFoot = Math.max(...this.preFoot.map(f => f.d), 0);
      this.events.push('takeoff');
    } else if (this.state === 'air') {
      this.airMaxFoot = Math.max(this.airMaxFoot, this.footDiff);
      if (this.height < JUMP_DOWN) {
        this.state = 'ground';
        this.lastHop = { oneFoot: this.airMaxFoot > FOOT_UP, maxFoot: this.airMaxFoot, landFoot: this.footDiff, t };
        this.events.push('land');
      } else if (t - this.airStart > 1.2) { // không thể bay lâu vậy → người đã di chuyển, đặt lại mốc
        this.state = 'ground'; this.baseHip = hy; this.baseNose = ny;
      }
    }
    if (this.state === 'air') this.lastAirT = t;
    if (this.duck > DUCK) this.lastDuckT = t;

    // Cập nhật mốc đứng: nhanh khi gần mốc, chậm khi lệch lâu (người tiến/lùi)
    if (this.state === 'ground') {
      const near = Math.abs(this.height) < 0.1 && Math.abs(this.duck) < 0.12;
      if (near) { this.offT = 0; this.baseHip += (hy - this.baseHip) * 0.05; this.baseNose += (ny - this.baseNose) * 0.05; }
      else {
        this.offT += dt;
        if (this.offT > 2.5) { this.baseHip += (hy - this.baseHip) * 0.08; this.baseNose += (ny - this.baseNose) * 0.08; }
      }
    }

    // Mức vận động: tốc độ trung bình các khớp
    const ids = [LM.NOSE, LM.L_EL, LM.R_EL, LM.L_WR, LM.R_WR, LM.L_KN, LM.R_KN, LM.L_AN, LM.R_AN];
    let sum = 0, n = 0;
    for (const i of ids) if (pose.vis(i, 0.4)) { sum += pose.speed(i); n++; }
    const e = n ? sum / n : 0;
    this.energy += (e - this.energy) * Math.min(1, dt * 6);
  }

  get inAir() { return this.state === 'air'; }
  get ducking() { return this.duck > DUCK; }
  jumpedWithin(t, w) { return t - this.lastAirT <= w; }
  duckedWithin(t, w) { return t - this.lastDuckT <= w; }
}
