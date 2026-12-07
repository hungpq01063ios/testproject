// Nhận dạng tư thế (MediaPipe Pose Landmarker) + làm mượt + quy đổi sang toạ độ màn hình (đã lật gương).

export const LM = {
  NOSE: 0, L_EYE: 2, R_EYE: 5,
  L_SH: 11, R_SH: 12, L_EL: 13, R_EL: 14, L_WR: 15, R_WR: 16,
  L_IDX: 19, R_IDX: 20, L_HIP: 23, R_HIP: 24,
  L_KN: 25, R_KN: 26, L_AN: 27, R_AN: 28, L_FT: 31, R_FT: 32,
};

export const BONES = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 31], [28, 32],
];

const CDN_VER = '0.10.14';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${CDN_VER}`;
const MODEL_URLS = [
  'vendor/models/pose_landmarker_lite.task',
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
];

/** Tạo PoseLandmarker: ưu tiên bản offline trong vendor/, nếu thiếu thì dùng CDN. */
export async function createLandmarker(onStatus = () => {}) {
  let vision, wasmBase;
  try {
    vision = await import('../vendor/mediapipe/vision_bundle.mjs');
    wasmBase = new URL('../vendor/mediapipe/wasm', import.meta.url).href;
    onStatus('Đang nạp bộ nhận dạng (offline)…');
  } catch {
    onStatus('Đang tải bộ nhận dạng từ Internet…');
    vision = await import(/* @vite-ignore */ `${CDN}/vision_bundle.mjs`);
    wasmBase = `${CDN}/wasm`;
  }
  const fileset = await vision.FilesetResolver.forVisionTasks(wasmBase);
  let lastErr;
  for (const modelAssetPath of MODEL_URLS) {
    for (const delegate of ['GPU', 'CPU']) {
      try {
        return await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath, delegate },
          runningMode: 'VIDEO',
          numPoses: 4, // nhận nhiều người để khoá đúng người chơi / chơi 2 người
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      } catch (e) { lastErr = e; }
    }
  }
  throw lastErr || new Error('Không tạo được bộ nhận dạng tư thế');
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Tư thế đã quy đổi ra pixel màn hình, làm mượt và có vận tốc. */
export class Pose {
  constructor() {
    this.pts = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
    this.vel = Array.from({ length: 33 }, () => ({ x: 0, y: 0 }));
    this.ok = false;
    this.scale = 120;      // chiều dài thân (vai → hông), px
    this.lostTime = 0;
    this.W = 1; this.H = 1;
  }

  /** raw: mảng 33 điểm chuẩn hoá {x,y,visibility} theo khung video (chưa lật); rect: vùng vẽ video. */
  update(raw, rect, dt, W, H) {
    this.W = W; this.H = H;
    if (!raw) {
      this.lostTime += dt;
      if (this.lostTime > 0.4) this.ok = false;
      for (const v of this.vel) { v.x = 0; v.y = 0; }
      return;
    }
    const first = !this.ok;
    const a = 0.6; // hệ số làm mượt (cao = bám nhanh)
    for (let i = 0; i < 33; i++) {
      const r = raw[i];
      const sx = rect.x + (1 - r.x) * rect.w; // lật gương
      const sy = rect.y + r.y * rect.h;
      const p = this.pts[i], v = this.vel[i];
      const vis = r.visibility ?? 1;
      if (first) {
        p.x = sx; p.y = sy; v.x = 0; v.y = 0;
      } else {
        const nx = p.x + (sx - p.x) * a, ny = p.y + (sy - p.y) * a;
        const d = Math.max(dt, 1 / 120);
        v.x += ((nx - p.x) / d - v.x) * 0.6;
        v.y += ((ny - p.y) / d - v.y) * 0.6;
        p.x = nx; p.y = ny;
      }
      p.v = first ? vis : p.v + (vis - p.v) * 0.5;
    }
    const s = dist(this.mid(LM.L_SH, LM.R_SH), this.mid(LM.L_HIP, LM.R_HIP));
    this.scale = first ? Math.max(40, s) : this.scale + (Math.max(40, s) - this.scale) * 0.1;
    this.ok = true;
    this.lostTime = 0;
  }

  p(i) { return this.pts[i]; }
  vis(i, th = 0.5) { return this.ok && this.pts[i].v >= th; }
  mid(a, b) { const p = this.pts[a], q = this.pts[b]; return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; }
  get shoulderMid() { return this.mid(LM.L_SH, LM.R_SH); }
  get hipMid() { return this.mid(LM.L_HIP, LM.R_HIP); }
  get shoulderWidth() { return Math.max(20, dist(this.pts[LM.L_SH], this.pts[LM.R_SH])); }
  speed(i) { return Math.hypot(this.vel[i].x, this.vel[i].y) / this.scale; } // thân/giây

  inScreen(i, m = 0) {
    const p = this.pts[i];
    return p.x >= -m && p.x <= this.W + m && p.y >= -m && p.y <= this.H + m;
  }
  upperBodyVisible() {
    return this.ok && [LM.NOSE, LM.L_SH, LM.R_SH].every(i => this.vis(i) && this.inScreen(i));
  }
  /** Thấy từ đầu tới đầu gối là đủ chơi (không bắt buộc thấy cổ chân → đứng gần camera hơn). */
  legsVisible() {
    return this.ok && [LM.NOSE, LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP, LM.L_KN, LM.R_KN]
      .every(i => this.vis(i, 0.45) && this.inScreen(i, 10));
  }
  anklesVisible() { return this.vis(LM.L_AN, 0.5) && this.vis(LM.R_AN, 0.5) && this.inScreen(LM.L_AN) && this.inScreen(LM.R_AN); }
  /** Độ cao "mặt đất" dưới chân: cổ chân nếu thấy, nếu không thì ước lượng từ đầu gối. */
  groundY() {
    if (this.anklesVisible()) return (this.pts[LM.L_AN].y + this.pts[LM.R_AN].y) / 2;
    return (this.pts[LM.L_KN].y + this.pts[LM.R_KN].y) / 2 + this.scale * 0.85;
  }
  /** Các điểm "bàn tay" dùng để chạm (ưu tiên ngón trỏ, rồi cổ tay). */
  hands(th = 0.4) {
    const out = [];
    for (const [idx, wr] of [[LM.L_IDX, LM.L_WR], [LM.R_IDX, LM.R_WR]]) {
      if (this.vis(idx, th)) out.push(this.pts[idx]);
      else if (this.vis(wr, th)) out.push(this.pts[wr]);
    }
    return out;
  }
  feet(th = 0.5) {
    return [LM.L_FT, LM.R_FT, LM.L_AN, LM.R_AN].filter(i => this.vis(i, th)).map(i => this.pts[i]);
  }
}

export function angleAt(a, b, c) {
  const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
  const d = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) || 1;
  return Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / d))) * 180 / Math.PI;
}
export { dist };
