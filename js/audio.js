// Âm thanh tổng hợp bằng WebAudio (không cần file) + giọng đọc tiếng Việt.

let ac = null, master = null;
const settings = { sound: true, voice: true };

export function initAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
}

function tone(freq, dur = 0.15, { type = 'sine', vol = 0.3, to = null, delay = 0 } = {}) {
  if (!ac || !settings.sound) return;
  const t0 = ac.currentTime + delay;
  const o = ac.createOscillator(), gn = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  gn.gain.setValueAtTime(0.0001, t0);
  gn.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gn).connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise(dur = 0.2, vol = 0.2, hp = 800) {
  if (!ac || !settings.sound) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain();
  src.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; gn.gain.value = vol;
  src.connect(f).connect(gn).connect(master); src.start();
}

export const Sfx = {
  settings,
  pop() { noise(0.12, 0.35, 1500); tone(900, 0.08, { type: 'triangle', vol: 0.2, to: 300 }); },
  ding() { tone(880, 0.12, { type: 'triangle' }); tone(1320, 0.2, { type: 'triangle', delay: 0.08 }); },
  good() { [523, 659, 784].forEach((f, i) => tone(f, 0.15, { type: 'triangle', delay: i * 0.07 })); },
  buzz() { tone(160, 0.35, { type: 'sawtooth', vol: 0.18, to: 90 }); },
  whoosh() { noise(0.25, 0.15, 400); tone(300, 0.25, { type: 'sine', vol: 0.1, to: 900 }); },
  tick() { tone(1000, 0.05, { type: 'square', vol: 0.08 }); },
  hop() { tone(400, 0.12, { type: 'sine', vol: 0.25, to: 800 }); },
  count() { tone(660, 0.15, { type: 'square', vol: 0.12 }); },
  go() { tone(990, 0.35, { type: 'square', vol: 0.15 }); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.25, delay: i * 0.12 })); },
  select() { tone(700, 0.08, { type: 'triangle' }); tone(1050, 0.12, { type: 'triangle', delay: 0.06 }); },
};

// Nhạc nền vui nhộn cho trò "Đèn xanh – Đèn đỏ"
let musicTimer = null, nextNote = 0, step = 0;
const MELODY = [72, 76, 79, 76, 77, 74, 71, 74, 72, 76, 79, 84, 83, 79, 76, 74];
const BASS = [48, 48, 55, 55, 53, 53, 55, 55];
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export const Music = {
  start() {
    if (!ac || musicTimer) return;
    nextNote = ac.currentTime + 0.05; step = 0;
    musicTimer = setInterval(() => {
      while (nextNote < ac.currentTime + 0.2) {
        const d = ac.currentTime;
        const delay = Math.max(0, nextNote - d);
        tone(mtof(MELODY[step % 16]), 0.16, { type: 'square', vol: 0.07, delay });
        if (step % 2 === 0) tone(mtof(BASS[(step / 2) % 8]), 0.25, { type: 'triangle', vol: 0.18, delay });
        if (step % 4 === 2) noise(0.05, 0.08, 4000);
        nextNote += 0.16; step++;
      }
    }, 50);
  },
  stop() { clearInterval(musicTimer); musicTimer = null; },
  get playing() { return !!musicTimer; },
};

let viVoice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  viVoice = speechSynthesis.getVoices().find(v => /^vi/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }

/** iPhone/iPad chỉ cho đọc nếu lần đọc đầu tiên nằm trong một lần chạm: gọi hàm này trong sự kiện bấm. */
let voiceUnlocked = false;
export function unlockVoice() {
  if (voiceUnlocked || !('speechSynthesis' in window)) return;
  voiceUnlocked = true;
  pickVoice();
  const u = new SpeechSynthesisUtterance(' '); u.volume = 0;
  speechSynthesis.speak(u);
}

/** Đọc câu tiếng Việt (chỉ khi máy có giọng tiếng Việt). */
export function say(text, { interrupt = true } = {}) {
  if (!settings.voice || !viVoice) return;
  if (interrupt) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = viVoice; u.lang = viVoice.lang; u.rate = 1.05; u.pitch = 1.15;
  speechSynthesis.speak(u);
}
