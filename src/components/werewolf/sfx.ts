"use client";

import { sound } from "@/lib/sound";

/** Âm thanh của làng, tổng hợp bằng Web Audio. Dùng chung nút tắt tiếng với cả trang. */
let ctx: AudioContext | null = null;

function tone(freq: number, seconds: number, { type = "sine" as OscillatorType, to = freq, volume = 0.12, at = 0 } = {}) {
  if (sound.isMuted() || typeof window === "undefined") return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds);
  } catch {
    // Trình duyệt chặn âm thanh thì chơi không tiếng
  }
}

export const sfx = {
  howl() { tone(180, 0.7, { to: 430 }); tone(430, 1.4, { to: 210, at: 0.7 }); },
  bell() { [392, 523, 659].forEach((f, i) => tone(f, 1.2, { at: i * 0.18 })); },
  pop() { tone(520, 0.07, { volume: 0.05 }); },
  stab() { tone(300, 0.4, { type: "sawtooth", to: 50, volume: 0.09 }); },
  beat() { tone(70, 0.16, { to: 42, volume: 0.4 }); tone(64, 0.16, { to: 40, volume: 0.3, at: 0.24 }); },
  vote() { tone(150, 0.1, { type: "square", volume: 0.05 }); },
  drop() { tone(110, 0.9, { to: 36, volume: 0.4 }); },
};
