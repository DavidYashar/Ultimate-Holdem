import { useEffect, useRef, useState, type CSSProperties } from 'react';

const RACK_DENOMS = [
  { value: 500, tone: 'gold' },
  { value: 100, tone: 'black' },
  { value: 25, tone: 'red' },
  { value: 5, tone: 'blue' },
];

const CHIP_COLORS = {
  white: '#f3eee9',
  red: '#913c3e',
  blue: '#159fff',
  green: '#81d45e',
} as const;

export function chipTone(value: number): keyof typeof CHIP_COLORS {
  if (value >= 100) return 'green';
  if (value >= 50) return 'blue';
  if (value >= 25) return 'red';
  return 'white';
}

/** The chip face used on the tray and on the felt wagers, one shared design. */
export function ChipFace({
  value,
  size = 40,
  label,
}: {
  value: number;
  size?: number;
  label?: string;
}) {
  const tone = chipTone(value);
  const color = CHIP_COLORS[tone];
  const ink = tone === 'red' ? '#f3eee9' : '#18181b';
  return (
    <svg className="chip-face" width={size} height={size} viewBox="0 0 40 40" role="img" aria-label={`${value} chip`}>
      <circle cx="20" cy="20" r="19" fill={color} stroke="#26262a" strokeWidth="1" />
      <circle cx="20" cy="20" r="16.15" fill="none" stroke="#25252a" strokeWidth="4.7" pathLength={6} strokeDasharray="0.4 0.6" />
      <circle cx="20" cy="20" r="13.4" fill={color} stroke="#313136" strokeWidth="0.8" />
      <text x="20" y="24" textAnchor="middle" fill={ink} fontSize="11" fontWeight="800" fontFamily="system-ui">
        {label ?? value}
      </text>
    </svg>
  );
}

function useAnimatedNumber(value: number): number {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    const from = fromRef.current;
    const to = value;
    if (from === to) return undefined;
    let frame = 0;
    const started = performance.now();
    const duration = 420;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else fromRef.current = to;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return display;
}

function DesktopRack({ amount, onAdd }: { amount: number; onAdd?: (value: number) => void }) {
  // Each complete tray bundle is worth 400. Reserve an odd 25 when needed
  // before making change with the denominations divisible by ten.
  let bundles = Math.floor(amount / 400);
  let change = amount % 400;
  if (bundles > 0 && change < 25 && change % 10 >= 5) {
    bundles -= 1;
    change += 400;
  }
  const quarters = change >= 25 && change % 10 >= 5 ? 1 : 0;
  change -= quarters * 25;
  const hundreds = Math.floor(change / 100);
  change %= 100;
  const fifties = Math.floor(change / 50);
  change %= 50;
  const rows = [
    [10, bundles * 5 + Math.floor(change / 10)],
    [25, bundles * 2 + quarters],
    [50, bundles * 2 + fifties],
    [100, bundles * 2 + hundreds],
  ];
  const credit = change % 10;
  return (
    <div className="desktop-tray">
      {rows.map(([value, count], lane) => {
        const color = ['#f3eee9', '#913c3e', '#159fff', '#81d45e'][lane];
        const ink = lane === 1 ? '#f3eee9' : '#18181b';
        const capacity = Math.max(36, ...rows.map(([, quantity]) => quantity));
        const length = Math.max(0, count - 1) * 160 / capacity;
        // Render the stack as a continuous roll once individual rims are subpixel.
        const edges = Math.min(count, 161);
        return (
          <button
            type="button"
            className="tray-lane"
            key={value}
            onClick={() => onAdd?.(value)}
            disabled={!onAdd}
            aria-label={onAdd ? `Add a ${value} chip to the ante` : `${count} chips worth ${value} each`}
          >
            <svg viewBox="0 0 210 32" aria-hidden="true">
              {Array.from({ length: edges }, (_, i) => {
                const front = i === edges - 1;
                const x = 17 + (edges > 1 ? length * (1 - i / (edges - 1)) : 0);
                return (
                  <g key={i} transform={`translate(${x} 16) scale(${front ? Math.cos(Math.PI / 6) : 0.65} 1)`}>
                    <circle r="14" fill={color} stroke="#26262a" strokeWidth=".8" />
                    <circle r="12.5" fill="none" stroke="#25252a" strokeWidth="2.6" strokeDasharray="5 8" />
                    {front && <>
                      <circle r="10.6" fill={color} stroke="#313136" strokeWidth=".8" />
                      <text textAnchor="middle" y="3.7" fill={ink} fontSize="10.5" fontFamily="system-ui" fontWeight="800">{value}</text>
                    </>}
                  </g>
                );
              })}
            </svg>
            <span>{count === 0 ? value + ' ' : ''}&times;{count}</span>
          </button>
        );
      })}
      <div className="tray-balance">{credit > 0 && <span>Loose credit {credit} · </span>}Total {amount.toLocaleString('en-US')}</div>
    </div>
  );
}

/** A dealer-style rack of chips for the player's remaining bankroll. */
export function ChipRack({ amount, onAdd }: { amount: number; onAdd?: (value: number) => void }) {
  const display = useAnimatedNumber(amount);
  let rest = Math.max(0, amount);
  const stacks = RACK_DENOMS.map((denom) => {
    const raw = Math.floor(rest / denom.value);
    rest -= raw * denom.value;
    return { ...denom, count: Math.min(raw, 5) };
  });

  return (
    <div className="bankroll-rack" aria-label={`${amount.toLocaleString('en-US')} chips in the rack`}>
      <div className="rack-columns" aria-hidden="true">
        {stacks.map((stack) => (
          <div className={`rack-column ${stack.tone}`} key={stack.value}>
            <span className="rack-slot" />
            {Array.from({ length: stack.count }, (_, index) => (
              <span className="rack-chip" key={index} />
            ))}
          </div>
        ))}
      </div>
      <span className="rack-total">{display.toLocaleString('en-US')}</span>
      <DesktopRack amount={amount} onAdd={onAdd} />
    </div>
  );
}

export type RackStyle = CSSProperties;
