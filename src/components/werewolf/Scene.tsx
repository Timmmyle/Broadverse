import type { Mood, PlayerRole } from "@/lib/werewolf/types";

/** Hình vẽ của làng Ma Sói. Toàn bộ là SVG vẽ tay, không cần tải ảnh. */

const TINTS = ["#ffcb3d", "#ff9d76", "#8fd0c6", "#f2a0b5", "#c6d96b", "#e8dcc0", "#d98a4b", "#9fb8e8", "#e6b04f", "#b7e0a5", "#d7a8dd", "#f07f6a"];
const BROWS: Partial<Record<Mood, string>> = {
  nong: "M33 38l12 6M67 38l-12 6",
  nhat: "M33 42l11-6M67 42l-11-6",
  lanh: "M33 38h12M55 38h12",
  logic: "M33 37h12M55 41l12-5",
};

export function Chick({ seat, mood, dead = false, role }: { seat: number; mood?: Mood; dead?: boolean; role?: PlayerRole | null }) {
  const color = TINTS[seat % TINTS.length];
  const wolf = role === "WEREWOLF";
  const eye = wolf ? "#d0293b" : "#1b1512";
  const brow = mood && BROWS[mood];
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {wolf ? (
        <>
          <path d="M18 40L16 4l28 18zM82 40L84 4 56 22z" fill="#5b6469" />
          <path d="M23 30l-2-16 13 9zM77 30l2-16-13 9z" fill="#d0293b" />
        </>
      ) : (
        <path d="M42 16c-4-12 8-14 9-5 5-9 15-2 8 7z" fill="#d0293b" />
      )}
      <path d="M50 14c26 0 40 20 40 44S74 96 50 96 10 82 10 58s14-44 40-44z" fill={color} />
      <path d="M90 58c0 24-16 38-40 38-14 0-25-5-32-13 40 6 62-18 60-52 8 7 12 17 12 27z" opacity=".16" />
      <path d="M14 60c-10 2-10 16 0 18M86 60c10 2 10 16 0 18" fill={color} />
      <path d="M41 60l9-6 9 6-9 10z" fill="#ef6c2c" />
      <path d="M41 60h18l-9 10z" fill="#b9451a" />
      {dead ? (
        <path d="M35 44l9 9m0-9l-9 9M56 44l9 9m0-9l-9 9" stroke="#1b1512" strokeWidth="4" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="39" cy="49" r="5" fill={eye} />
          <circle cx="61" cy="49" r="5" fill={eye} />
          <circle cx="41" cy="47" r="1.6" fill="#fff" />
          <circle cx="63" cy="47" r="1.6" fill="#fff" />
        </>
      )}
      {brow && <path d={brow} stroke="#1b1512" strokeWidth="4" strokeLinecap="round" fill="none" />}
    </svg>
  );
}

const TREES = [20, 60, 215, 360, 395, 430, 600, 640, 690, 735, 945, 980].map((x, i) => {
  const h = 90 + ((i * 37) % 60);
  return `M${x} ${440 - h}l${h * 0.34} ${h}h-${h * 0.68}z`;
});
const STARS = [[120, 90], [260, 50], [410, 120], [560, 60], [880, 80], [930, 200], [70, 210]];

export function Village() {
  return (
    <svg className="scene" viewBox="0 0 1000 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ws-day" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#9c4a3a" /><stop offset=".6" stopColor="#eda765" /></linearGradient>
        <linearGradient id="ws-night" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#071b26" /><stop offset=".65" stopColor="#1f5a5c" /></linearGradient>
        <radialGradient id="ws-glow"><stop stopColor="#ff9a4d" stopOpacity=".75" /><stop offset="1" stopColor="#ff9a4d" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1000" height="800" fill="url(#ws-day)" />
      <circle className="sun" cx="740" cy="170" r="74" fill="#ffe0a3" />
      <rect className="night" width="1000" height="800" fill="url(#ws-night)" />
      <g className="night" fill="#e9f3e4">{STARS.map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.3" />)}</g>
      <g className="moon">
        <circle cx="740" cy="150" r="70" fill="#f0ead0" />
        <g fill="#d9d1b2"><circle cx="718" cy="134" r="13" /><circle cx="764" cy="168" r="19" /><circle cx="752" cy="118" r="8" /></g>
      </g>
      <path d="M0 330C120 250 220 300 340 262S560 210 700 280s200 0 300-40V800H0Z" fill="#17474a" />
      <path d={TREES.join("")} fill="#0f3437" />
      <path d="M90 400l58-52 58 52v60H90zM790 392l66-58 66 58v68H790zM250 408l42-38 42 38v46h-84z" fill="#0b282b" />
      <path d="M130 412h18v22h-18zM166 412h18v22h-18zM826 408h20v24h-20zM872 408h20v24h-20zM282 416h16v18h-16z" fill="#ffb45e" />
      <path d="M0 455C200 420 800 420 1000 455V800H0Z" fill="#123a35" />
      <ellipse cx="500" cy="600" rx="430" ry="170" fill="#1d4f42" />
      <circle cx="500" cy="570" r="230" fill="url(#ws-glow)" />
      <path d="M440 618l120-26 6 14-120 26zM440 592l120 26-6 14-120-26z" fill="#4a2b1b" />
      <path className="flame" d="M500 480c14 36 52 50 46 92-4 26-24 36-46 36s-44-12-46-38c-2-30 30-44 46-90z" fill="#ff6a3d" />
      <path className="flame b" d="M502 530c8 20 24 28 20 50-2 16-12 22-22 22s-22-8-22-24c0-18 18-24 24-48z" fill="#ffd36b" />
    </svg>
  );
}

export function Sign({ kind }: { kind: "shield" | "moon" | "eye" | "eyeHit" | "house" | "mark" }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {kind === "shield" && <><path d="M50 8l36 12v28c0 24-16 38-36 46C30 86 14 72 14 48V20z" fill="#2f7f74" /><path d="M50 8v86c20-8 36-22 36-46V20z" fill="#225f57" /></>}
      {kind === "moon" && <path d="M64 10a42 42 0 1 0 26 60A36 36 0 0 1 64 10z" fill="#4f7f86" />}
      {(kind === "eye" || kind === "eyeHit") && (
        <>
          <path d="M6 50q44-50 88 0-44 50-88 0z" fill="#fff" stroke="#1b1512" strokeWidth="5" />
          <circle cx="50" cy="50" r="17" fill={kind === "eyeHit" ? "#d0293b" : "#7c8f8c"} />
          <circle cx="50" cy="50" r="7" fill="#1b1512" />
        </>
      )}
      {kind === "house" && <><path d="M10 52L50 16l40 36v38H10z" fill="#a3541f" /><path d="M42 62h16v28H42z" fill="#ffd36b" /></>}
      {kind === "mark" && <path d="M26 12L14 84M50 10L40 90M76 12L66 86" stroke="#ff3b50" strokeWidth="9" strokeLinecap="round" />}
    </svg>
  );
}

/** Chỗ ngồi quanh đống lửa, tính theo phần trăm. */
export function seatAt(seat: number, total: number): [number, number] {
  const angle = -Math.PI / 2 + ((seat + 0.5) * 2 * Math.PI) / total;
  return [50 + 41 * Math.cos(angle), 52 + 36 * Math.sin(angle)];
}
