/** The blade that crosses the screen on a Tic Tac Toe win, tip pointing right. */
export function Katana() {
  return (
    <svg className="katana" viewBox="0 0 640 48" aria-hidden="true">
      {/* blade */}
      <path d="M170 20 C330 14 480 10 636 16 C600 24 470 30 330 30 L170 30 Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2.5" />
      {/* hamon (temper line) */}
      <path d="M180 27 C230 24 260 28 300 25 C350 22 380 27 430 23 C480 20 540 22 600 19" fill="none" stroke="var(--ink)" strokeWidth="1" opacity="0.5" />
      {/* habaki */}
      <rect x="158" y="17" width="14" height="16" fill="var(--red)" stroke="var(--ink)" strokeWidth="2" />
      {/* tsuba */}
      <ellipse cx="150" cy="25" rx="8" ry="22" fill="var(--ink)" />
      {/* tsuka (handle) with red ito wrap */}
      <rect x="20" y="16" width="124" height="18" rx="4" fill="var(--ink)" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <path key={i} d={`M${30 + i * 16} 16 L${38 + i * 16} 25 L${30 + i * 16} 34 L${22 + i * 16} 25 Z`} fill="var(--red)" />
      ))}
      <rect x="12" y="15" width="12" height="20" rx="3" fill="var(--ink)" />
    </svg>
  );
}
