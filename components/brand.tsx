/* Taximeter's drawn identity: the roof sign mark and a small line-icon set.
   Inline SVG so it inherits colour and stays crisp at any size. */

/** The mark: a taxi roof sign with a meter "TM" readout and the checker band. */
export function TaxiMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect x="1" y="1" width="38" height="38" rx="11" fill="#121419" />
      {/* roof sign */}
      <path d="M8 24 L11.5 12.5 Q12.2 10.5 14.3 10.5 H25.7 Q27.8 10.5 28.5 12.5 L32 24 Z" fill="#F5B301" />
      {/* meter readout */}
      <rect x="13" y="14" width="14" height="6.5" rx="2" fill="#121419" />
      <rect x="15" y="16.5" width="2.2" height="1.6" rx="0.5" fill="#F5B301" />
      <rect x="18.9" y="16.5" width="2.2" height="1.6" rx="0.5" fill="#F5B301" />
      <rect x="22.8" y="16.5" width="2.2" height="1.6" rx="0.5" fill="#F5B301" />
      {/* checker band */}
      <g>
        <rect x="7" y="25" width="26" height="6" rx="1.5" fill="#F5B301" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <rect key={`a${i}`} x={7 + i * 2.89} y={i % 2 ? 28 : 25} width="2.89" height="3" fill="#121419" />
        ))}
      </g>
    </svg>
  );
}

export function Wordmark({ dark = true }: { dark?: boolean }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <TaxiMark size={36} />
      <span
        className="tm-display"
        style={{ fontSize: 19, color: dark ? "var(--street-ink)" : "var(--foreground)", letterSpacing: "-0.02em" }}
      >
        Taxi<span style={{ color: "var(--accent)" }}>meter</span>
      </span>
    </span>
  );
}

type IconName =
  | "overview" | "map" | "taxi" | "driver" | "fare" | "report" | "settings" | "logout"
  | "plus" | "qr" | "print" | "check" | "pause" | "play" | "signal" | "route" | "clock"
  | "phone" | "arrow" | "spark" | "lock" | "cash" | "pin" | "close";

const PATHS: Record<IconName, React.ReactNode> = {
  overview: <><rect x="3" y="3" width="7.5" height="9" rx="2" /><rect x="13.5" y="3" width="7.5" height="5.5" rx="2" /><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="2" /><rect x="3" y="15" width="7.5" height="6" rx="2" /></>,
  map: <><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z" /><path d="M9 4v14M15 6v14" /></>,
  taxi: <><path d="M5 16.5V12l1.8-4.6A2 2 0 0 1 8.7 6h6.6a2 2 0 0 1 1.9 1.4L19 12v4.5" /><rect x="3.5" y="12" width="17" height="5" rx="1.6" /><path d="M10 6V4h4v2" /><circle cx="7.5" cy="19" r="1.6" /><circle cx="16.5" cy="19" r="1.6" /></>,
  driver: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></>,
  fare: <><rect x="4" y="3" width="16" height="18" rx="3" /><rect x="7" y="6" width="10" height="4.5" rx="1.2" /><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01M16 17.5h.01" strokeWidth="2.6" /></>,
  report: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" /></>,
  logout: <><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 16l-4-4 4-4M6 12h10" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  qr: <><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2" /><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2" /><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2" /><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM18 14h2.5M14 18v2.5" /></>,
  print: <><path d="M7 9V3.5h10V9" /><rect x="3.5" y="9" width="17" height="8" rx="2" /><path d="M7 14h10v6.5H7z" /></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7.5" /></>,
  pause: <><rect x="6.5" y="5" width="3.5" height="14" rx="1" /><rect x="14" y="5" width="3.5" height="14" rx="1" /></>,
  play: <><path d="M7 5v14l12-7L7 5Z" /></>,
  signal: <><path d="M5 12.5a10 10 0 0 1 14 0M8 15.5a5.5 5.5 0 0 1 8 0" /><circle cx="12" cy="18.5" r="1.2" /></>,
  route: <><circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="6" r="2.2" /><path d="M8 18h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  phone: <><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  spark: <><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></>,
  lock: <><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  cash: <><rect x="2.5" y="6" width="19" height="12" rx="2.5" /><circle cx="12" cy="12" r="2.8" /><path d="M6 9.5v5M18 9.5v5" /></>,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>,
  close: <><path d="M6 6l12 12M18 6 6 18" /></>,
};

export function Icon({ name, size = 18, stroke = 1.9 }: { name: IconName; size?: number; stroke?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ flex: "none" }}
    >
      {PATHS[name]}
    </svg>
  );
}

export type { IconName };

/** Initials avatar with a stable colour per name. */
const AVATAR_TONES = [
  ["#fdf1cc", "#8a6400"], ["#e3e8fb", "#3550b8"], ["#dcf3e7", "#13724a"],
  ["#fbe3e3", "#a83232"], ["#efe6fb", "#6b3fb8"], ["#e2f2f6", "#1d6e83"],
];
export function Avatar({ name, src, size = 38 }: { name: string; src?: string | null; size?: number }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="tm-avatar" src={src} alt="" width={size} height={size} style={{ width: size, height: size }} />;
  }
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [bg, fg] = AVATAR_TONES[h % AVATAR_TONES.length];
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <span className="tm-avatar" style={{ background: bg, color: fg, width: size, height: size }}>
      {initials || "?"}
    </span>
  );
}
