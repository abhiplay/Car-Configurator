import type { WheelStyle } from '../domain/types';

const SPOKES: Record<WheelStyle, { count: number; width: number; twin: boolean }> = {
  'five-spoke': { count: 5, width: 9, twin: false },
  'ten-spoke': { count: 10, width: 3.5, twin: false },
  'six-spoke': { count: 6, width: 4, twin: true },
  star: { count: 5, width: 7, twin: false },
};

/** Category-appropriate thumbnail: a front-on wheel drawn from the same style data as the 3D wheel. */
export function WheelThumb({ style, rimColor, size = 88 }: { style: WheelStyle; rimColor: string; size?: number }) {
  const spec = SPOKES[style];
  const angles: number[] = [];
  for (let i = 0; i < spec.count; i++) {
    const a = (i / spec.count) * 360;
    if (spec.twin) angles.push(a - 6, a + 6);
    else angles.push(a);
  }
  const dark = rimColor.toLowerCase() < '#555555';
  // The star rim model has black spokes; its finish colour is on the lip.
  const spokeColor = style === 'star' ? '#1d1e20' : rimColor;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <circle cx="50" cy="50" r="48" fill="#1a1a1a" />
      <circle cx="50" cy="50" r="35" fill={dark ? '#3a3b3e' : '#5d6066'} />
      <circle cx="50" cy="50" r="27" fill="none" stroke="#8a8c90" strokeWidth="5" opacity=".5" />
      {angles.map((a, i) => (
        <rect
          key={i}
          x={50 - spec.width / 2}
          y={17}
          width={spec.width}
          height={30}
          rx={spec.width / 2}
          fill={spokeColor}
          transform={`rotate(${a} 50 50)`}
        />
      ))}
      <circle cx="50" cy="50" r="35" fill="none" stroke={rimColor} strokeWidth="3" />
      <circle cx="50" cy="50" r="8" fill={spokeColor} />
      <circle cx="50" cy="50" r="3.5" fill="#222" />
    </svg>
  );
}
