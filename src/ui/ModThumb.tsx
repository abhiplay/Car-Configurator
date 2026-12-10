import { useId, type ReactNode } from 'react';
import type { ModComponent } from '../domain/types';

/**
 * Line-drawn thumbnail for a performance modification. Each component has one
 * recognisable icon; the variant changes the part's size or shape, and the part
 * that differs from the factory one is drawn in the accent colour (`.hi`).
 */
export function ModThumb({
  component,
  variant,
  color,
  upgraded,
  width = 64,
  height = 48,
}: {
  component: ModComponent;
  variant: string | null;
  color?: string;
  /** Not the factory option — used where the variant alone can't say so (e.g. engine parts). */
  upgraded: boolean;
  width?: number;
  height?: number;
}) {
  // useId may contain characters that are awkward inside url(#…); keep it plain.
  const gradientId = `mod-grad-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg
      className="mod-thumb"
      width={width}
      height={height}
      viewBox="0 0 64 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {draw(component, variant, color, upgraded, gradientId)}
    </svg>
  );
}

const hi = (upgraded: boolean) => (upgraded ? 'hi' : undefined);

/** Side-on car outline (facing left), shared by the body-wide parts. */
const carSide = (
  <>
    <path d="M6 32 L7 27 Q9 24 15 23 L23 16 Q27 13 35 13 L44 14 L52 21 Q58 22 58 26 V32" />
    <path d="M6 32 H11 M23 32 H41 M53 32 H58" />
    <circle cx="17" cy="32" r="5" />
    <circle cx="47" cy="32" r="5" />
  </>
);

function draw(
  component: ModComponent,
  variant: string | null,
  color: string | undefined,
  upgraded: boolean,
  gid: string,
): ReactNode {
  switch (component) {
    case 'front-splitter':
      // Front bumper in profile; the lip below it grows forward when extended.
      return (
        <>
          <path d="M58 10 H36 Q22 12 15 24 L13 33 H58" />
          <circle cx="44" cy="34" r="7" opacity=".35" />
          {variant === 'extended' ? (
            <path className="hi" d="M5 38 H40" strokeWidth={3} />
          ) : (
            <path d="M11 37 H34" />
          )}
        </>
      );

    case 'rear-wing':
      // Rear deck in profile (car facing left).
      return (
        <>
          <path d="M4 18 Q16 15 28 24 L50 26 Q57 27 57 33 V40 H4" />
          <circle cx="18" cy="40" r="6" opacity=".35" />
          {variant === 'ducktail' && <path className="hi" d="M46 26 Q53 25 59 20" strokeWidth={3} />}
          {variant === 'gt' && (
            <g className="hi">
              <path d="M42 25 Q38 16 43 9 M50 26 Q46 17 51 9" />
              <path d="M34 8 H60" strokeWidth={3} />
              <path d="M60 4 V12" />
            </g>
          )}
          {(variant === 'factory' || variant === null) && (
            <>
              <path d="M44 25 V19 M52 26 V19" />
              <path d="M38 18 H57" strokeWidth={3} />
            </>
          )}
        </>
      );

    case 'side-skirts':
      return (
        <>
          {carSide}
          {variant === 'extended' ? (
            <path className="hi" d="M23 37 H41" strokeWidth={3.5} />
          ) : (
            <path d="M24 35 H40" />
          )}
        </>
      );

    case 'rear-diffuser': {
      // Rear bumper seen from behind, with the diffuser strakes underneath.
      const race = variant === 'race';
      const strakes = race ? [14, 22, 32, 42, 50] : [20, 32, 44];
      return (
        <>
          <path d="M6 12 H58 V28 Q58 32 54 32 H10 Q6 32 6 28 Z" />
          <path d="M14 20 H22 M42 20 H50" opacity=".5" />
          <g className={race ? 'hi' : undefined}>
            <path d={race ? 'M10 32 L14 42 H50 L54 32' : 'M16 32 L18 37 H46 L48 32'} />
            {strakes.map((x) => (
              <path key={x} d={`M${x} 32 V${race ? 42 : 37}`} />
            ))}
          </g>
        </>
      );
    }

    case 'canards':
      // Front bumper seen head-on, with dive planes on the corners.
      return (
        <>
          <path d="M8 14 H56 V32 Q56 36 52 36 H12 Q8 36 8 32 Z" />
          <path d="M22 22 H42 V30 H22 Z" />
          <path d="M12 19 H18 M46 19 H52" opacity=".5" />
          {variant !== 'none' && variant !== null && (
            <g className="hi" strokeWidth={2.5}>
              <path d="M3 25 L10 22 M3 31 L10 28" />
              <path d="M61 25 L54 22 M61 31 L54 28" />
            </g>
          )}
        </>
      );

    case 'body-kit':
      return (
        <>
          {carSide}
          {variant === 'track' && (
            <g className="hi" strokeWidth={2.5}>
              <path d="M3 36 H12" />
              <path d="M24 36 H40" />
              <path d="M51 21 V16 M46 15 H60" />
              <path d="M53 36 H59" />
            </g>
          )}
        </>
      );

    case 'exhaust-system': {
      const outlet = variant === 'performance' ? 7 : variant === 'sport' ? 5.5 : 4;
      const up = variant === 'sport' || variant === 'performance';
      return (
        <>
          <path d="M4 24 H16" />
          <rect x="16" y="16" width="22" height="16" rx="5" />
          <path d="M38 24 H50" />
          <circle className={up ? 'hi' : undefined} cx={52} cy={24} r={outlet} strokeWidth={up ? 2.5 : 2} />
          {variant === 'performance' && <path className="hi" d="M22 21 H32 M22 27 H32" />}
        </>
      );
    }

    case 'exhaust-tips': {
      const fill =
        variant === 'black-ceramic' ? '#2a2a2c' : variant === 'burnt-titanium' ? `url(#${gid})` : '#d3d6da';
      return (
        <>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d39b45" />
              <stop offset=".5" stopColor="#7d5aa8" />
              <stop offset="1" stopColor="#3a7cc0" />
            </linearGradient>
          </defs>
          <path d="M4 10 H60" opacity=".35" />
          {[20, 44].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy={27} r={10} fill={fill} />
              <circle cx={cx} cy={27} r={6} fill="#fff" fillOpacity={variant === 'black-ceramic' ? 0.15 : 0.6} />
            </g>
          ))}
        </>
      );
    }

    case 'suspension': {
      // Coil spring on a damper; lower variants compress the spring.
      const top = variant === 'coilovers' ? 15 : variant === 'sport' ? 11 : 6;
      const bottom = 40;
      const coils = 5;
      const step = (bottom - 4 - top) / coils;
      let d = `M24 ${top + 2}`;
      for (let i = 0; i < coils; i++) {
        const y = top + 2 + i * step;
        d += ` L40 ${y + step / 2} L24 ${y + step}`;
      }
      return (
        <>
          <path d={`M22 ${top} H42`} strokeWidth={2.5} />
          <path d={`M32 ${top} V${bottom}`} opacity=".45" />
          <path className={hi(upgraded)} d={d} />
          <path d={`M22 ${bottom} H42`} strokeWidth={2.5} />
          {variant === 'coilovers' && <path className="hi" d="M26 36 H38 M26 33 H38" />}
          <path d="M10 44 H54" opacity=".35" />
        </>
      );
    }

    case 'brake-kit': {
      const big = variant === 'big' || variant === 'ceramic';
      const r = big ? 18 : 14;
      return (
        <>
          <circle cx="32" cy="25" r={r} fill={variant === 'ceramic' ? '#9a9da2' : undefined} fillOpacity={0.35} />
          <circle cx="32" cy="25" r="6" />
          {big &&
            [0, 60, 120, 180, 240, 300].map((a) => (
              <circle
                key={a}
                cx={32 + 12 * Math.cos((a * Math.PI) / 180)}
                cy={25 + 12 * Math.sin((a * Math.PI) / 180)}
                r="1"
                fill="currentColor"
              />
            ))}
          <path
            className={hi(upgraded)}
            d={big ? 'M17 12 Q32 1 47 12' : 'M21 14 Q32 6 43 14'}
            strokeWidth={big ? 6 : 5}
          />
        </>
      );
    }

    case 'calipers':
      return (
        <>
          <circle cx="32" cy="26" r="16" />
          <circle cx="32" cy="26" r="6" />
          <path
            d="M18 15 Q32 3 46 15"
            stroke={color ?? '#8a8c90'}
            strokeWidth={8}
          />
          <path d="M18 15 Q32 3 46 15" strokeWidth={1} opacity=".4" />
        </>
      );

    case 'ecu':
      return (
        <>
          <rect x="18" y="10" width="28" height="28" rx="3" />
          <path d="M24 10 V5 M32 10 V5 M40 10 V5 M24 38 V43 M32 38 V43 M40 38 V43 M18 18 H13 M18 30 H13 M46 18 H51 M46 30 H51" />
          {upgraded ? (
            <path className="hi" d="M34 15 L27 25 H33 L30 33 L37 23 H31 Z" strokeWidth={1.8} />
          ) : (
            <rect x="25" y="17" width="14" height="14" rx="1.5" opacity=".5" />
          )}
        </>
      );

    case 'turbo': {
      const r = upgraded ? 13 : 10;
      return (
        <g className={hi(upgraded)}>
          <circle cx="28" cy="27" r={r} />
          <path d={`M28 27 m-${r * 0.45} 0 a${r * 0.45} ${r * 0.45} 0 1 1 ${r * 0.45} ${r * 0.45}`} />
          <path d={`M28 ${27 - r} H52 V${27 - r + 9} H${28 + r * 0.7}`} />
          <path d={`M${28 - r} 27 H6`} />
        </g>
      );
    }

    case 'cooling': {
      const fins = upgraded ? 9 : 6;
      const x0 = upgraded ? 8 : 12;
      const w = upgraded ? 48 : 40;
      return (
        <>
          <rect className={hi(upgraded)} x={x0} y="10" width={w} height="28" rx="3" />
          {Array.from({ length: fins }, (_, i) => {
            const x = x0 + ((i + 1) * w) / (fins + 1);
            return <path key={i} d={`M${x} 14 V34`} opacity=".6" />;
          })}
          <path d="M32 38 V44" />
        </>
      );
    }
  }
}
