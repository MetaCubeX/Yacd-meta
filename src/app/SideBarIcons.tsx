import * as React from 'react';

export interface SideBarIconProps {
  isActive?: boolean;
  className?: string;
}

const RULER_TICKS: Array<{ x: number; height: number }> = [
  { x: 5.8, height: 3.0 },
  { x: 9.2, height: 3.9 },
  { x: 12.6, height: 3.0 },
];

const GEAR_OUTER =
  'M18.85 9.95Q19.13 10.62 19.85 10.66L20.69 10.71Q21.41 10.76 21.41 11.49L21.41 12.51Q21.41 13.24 20.69 13.29L19.85 13.34Q19.13 13.38 18.85 14.05L18.31 15.39Q18.02 16.06 18.5 16.61L19.05 17.24Q19.53 17.79 19.01 18.3L18.3 19.01Q17.79 19.53 17.24 19.05L16.61 18.5Q16.06 18.02 15.39 18.31L14.05 18.85Q13.38 19.13 13.34 19.85L13.29 20.69Q13.24 21.41 12.51 21.41L11.49 21.41Q10.76 21.41 10.71 20.69L10.66 19.85Q10.62 19.13 9.95 18.85L8.61 18.31Q7.94 18.02 7.39 18.5L6.76 19.05Q6.21 19.53 5.7 19.01L4.99 18.3Q4.47 17.79 4.95 17.24L5.5 16.61Q5.98 16.06 5.69 15.39L5.15 14.05Q4.87 13.38 4.15 13.34L3.31 13.29Q2.59 13.24 2.59 12.51L2.59 11.49Q2.59 10.76 3.31 10.71L4.15 10.66Q4.87 10.62 5.15 9.95L5.69 8.61Q5.98 7.94 5.5 7.39L4.95 6.76Q4.47 6.21 4.99 5.7L5.7 4.99Q6.21 4.47 6.76 4.95L7.39 5.5Q7.94 5.98 8.61 5.69L9.95 5.15Q10.62 4.87 10.66 4.15L10.71 3.31Q10.76 2.59 11.49 2.59L12.51 2.59Q13.24 2.59 13.29 3.31L13.34 4.15Q13.38 4.87 14.05 5.15L15.39 5.69Q16.06 5.98 16.61 5.5L17.24 4.95Q17.79 4.47 18.3 4.99L19.01 5.7Q19.53 6.21 19.05 6.76L18.5 7.39Q18.02 7.94 18.31 8.61Z';

const CAT_HEAD_HOLE =
  'M8.9 11.5L8.6 8.7Q8.6 8 9.3 8.4L11.1 9.6Q12 9.4 12.9 9.6L14.7 8.4Q15.4 8 15.4 8.7L15.1 11.5C15.7 13.8 14.3 15.8 12 15.8C9.7 15.8 8.3 13.8 8.9 11.5Z';

const LOGS_SHEET_PATH =
  'M5 7.4L5.3 3.4Q5.4 2.6 6.1 3L9.6 5.4H14.4L17.9 3Q18.6 2.6 18.7 3.4L19 7.4V16.2L14.2 21H6.6A1.6 1.6 0 0 1 5 19.4Z';

const LOGS_FOLD_PATH = 'M14.2 21V17.5A1.3 1.3 0 0 1 15.5 16.2H19Z';

export function OverviewIcon({ isActive, className }: SideBarIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M3 13.6L6.8 5.4Q7.3 4.3 8.2 5.1L10.9 7.4Q12 8 13.1 7.4L15.8 5.1Q16.7 4.3 17.2 5.4L21 13.2V18A2 2 0 0 1 19 20H5A2 2 0 0 1 3 18Z"
        className={
          isActive
            ? 'fill-[#5d7cb8] dark:max-[768px]:fill-[#7897d4] min-[769px]:fill-white/44'
            : 'fill-[#5d7cb8] dark:fill-[#7897d4]'
        }
      />
      <path
        d="M3 16.4L8.3 11.7Q9.1 11 10 11.5L13.3 13.4Q14.1 13.8 14.9 13.2L21 9.4V18A2 2 0 0 1 19 20H5A2 2 0 0 1 3 18Z"
        className={
          isActive
            ? 'fill-[#3d9cb0] dark:max-[768px]:fill-[#52b5ca] min-[769px]:fill-white'
            : 'fill-[#3d9cb0] dark:fill-[#52b5ca]'
        }
      />
    </svg>
  );
}

export function ProxiesIcon({ isActive, className }: SideBarIconProps) {
  const clipId = `${React.useId()}-clip`;
  const oceanClass = isActive
    ? 'fill-[#4d82bf] dark:max-[768px]:fill-[#6498d4] min-[769px]:fill-white/40'
    : 'fill-[#4d82bf] dark:fill-[#6498d4]';
  const landClass = isActive
    ? 'fill-[#4ca87a] dark:max-[768px]:fill-[#5ec28e] min-[769px]:fill-white'
    : 'fill-[#4ca87a] dark:fill-[#5ec28e]';
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <clipPath id={clipId}>
          <circle cx="12" cy="13.2" r="8" />
        </clipPath>
      </defs>
      <path d="M5.2 9.4L5 4.2Q5 3.2 5.9 3.7L10.3 5.7Z" className={oceanClass} />
      <path d="M18.8 9.4L19 4.2Q19 3.2 18.1 3.7L13.7 5.7Z" className={oceanClass} />
      <circle cx="12" cy="13.2" r="8" className={oceanClass} />
      <g clipPath={`url(#${clipId})`}>
        <path
          d="M3.5 10.2C5.9 9.5 8 9.9 8.7 11.3C9.3 12.5 8.4 13.8 7.7 14.7C7.1 15.4 7.7 16.5 8.7 17.6C9.4 18.4 9.2 20 8 21.5H3.5Z"
          className={landClass}
        />
        <path
          d="M15.2 5C14.2 6.8 14 8.6 14.9 9.9C15.8 11.1 17.6 11.3 17.2 13.1C16.9 14.7 15.3 15.6 15.6 17.4C16 19 17.8 20.1 20.5 18.8V5Z"
          className={landClass}
        />
      </g>
    </svg>
  );
}

export function RulesIcon({ isActive, className }: SideBarIconProps) {
  const maskId = `${React.useId()}-mask`;
  const bodyClass = isActive
    ? 'fill-[#e69d2c] dark:max-[768px]:fill-[#f0b044] min-[769px]:fill-white'
    : 'fill-[#e69d2c] dark:fill-[#f0b044]';
  const tickClass = isActive
    ? 'fill-[#9e6210] dark:max-[768px]:fill-[#8f560a] min-[769px]:hidden'
    : 'fill-[#9e6210] dark:fill-[#8f560a]';
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      {isActive ? (
        <defs>
          <mask id={maskId}>
            <rect width="24" height="24" fill="white" />
            {RULER_TICKS.map(({ x, height }) => (
              <rect
                key={x}
                x={x - 0.9}
                y="8.4"
                width="1.8"
                height={height + 0.3}
                rx="0.7"
                fill="black"
              />
            ))}
          </mask>
        </defs>
      ) : null}
      <g transform="rotate(-45 12 12)">
        <path d="M15.2 9.2L15.8 6.3Q16 5.6 16.6 6.1L18.1 8.8Z" className={bodyClass} />
        <path d="M20.4 9.2L19.8 6.3Q19.6 5.6 19 6.1L17.5 8.8Z" className={bodyClass} />
        <rect
          x="2.2"
          y="8.6"
          width="19"
          height="8"
          rx="2.1"
          mask={isActive ? `url(#${maskId})` : undefined}
          className={bodyClass}
        />
        {RULER_TICKS.map(({ x, height }) => {
          const yEnd = 8.6 + height;
          return (
            <path
              key={x}
              d={`M${x - 0.95} 8.6H${x + 0.95}V${yEnd - 0.75}A0.95 0.95 0 0 1 ${x - 0.95} ${yEnd - 0.75}Z`}
              className={tickClass}
            />
          );
        })}
      </g>
    </svg>
  );
}

export function ConnectionsIcon({ isActive, className }: SideBarIconProps) {
  const loopFillClass = isActive
    ? 'fill-[#4d82bf] dark:max-[768px]:fill-[#69a0dc] min-[769px]:fill-white'
    : 'fill-[#4d82bf] dark:fill-[#69a0dc]';
  const loopStrokeClass = isActive
    ? 'stroke-[#4d82bf] dark:max-[768px]:stroke-[#69a0dc] min-[769px]:stroke-white'
    : 'stroke-[#4d82bf] dark:stroke-[#69a0dc]';
  const bridgeClass = isActive
    ? 'stroke-[#7db0e0] dark:max-[768px]:stroke-[#93c5fd] min-[769px]:stroke-white/55'
    : 'stroke-[#7db0e0] dark:stroke-[#93c5fd]';
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M4.2 9.6L4.3 5.4Q4.3 4.5 5.1 4.9L8.6 7.7Z" className={loopFillClass} />
      <path d="M19.8 9.6L19.7 5.4Q19.7 4.5 18.9 4.9L15.4 7.7Z" className={loopFillClass} />
      <path
        d="M10.2 8.8H6.8A3.6 3.6 0 0 0 6.8 16H10.2"
        strokeWidth="3"
        strokeLinecap="round"
        className={loopStrokeClass}
      />
      <path
        d="M13.8 8.8H17.2A3.6 3.6 0 0 1 17.2 16H13.8"
        strokeWidth="3"
        strokeLinecap="round"
        className={loopStrokeClass}
      />
      <path d="M8.4 12.4H15.6" strokeWidth="3" strokeLinecap="round" className={bridgeClass} />
    </svg>
  );
}

export function LogsIcon({ isActive, className }: SideBarIconProps) {
  const maskId = `${React.useId()}-mask`;
  const sheetClass = isActive
    ? 'fill-[#85b0df] dark:max-[768px]:fill-[#7ca9db] min-[769px]:fill-white'
    : 'fill-[#85b0df] dark:fill-[#7ca9db]';
  const foldClass = isActive
    ? 'fill-[#c5ddf5] dark:max-[768px]:fill-[#bdd7f2] min-[769px]:fill-white/48'
    : 'fill-[#c5ddf5] dark:fill-[#bdd7f2]';
  const lineClass = isActive
    ? 'fill-[#3969a3] dark:max-[768px]:fill-[#2a5285] min-[769px]:hidden'
    : 'fill-[#3969a3] dark:fill-[#2a5285]';
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      {isActive ? (
        <defs>
          <mask id={maskId}>
            <rect width="24" height="24" fill="white" />
            <rect x="7.8" y="9.5" width="8.4" height="1.7" rx="0.85" fill="black" />
            <rect x="7.8" y="12.6" width="8.4" height="1.7" rx="0.85" fill="black" />
            <rect x="7.8" y="15.7" width="4.8" height="1.7" rx="0.85" fill="black" />
          </mask>
        </defs>
      ) : null}
      <path
        d={LOGS_SHEET_PATH}
        mask={isActive ? `url(#${maskId})` : undefined}
        className={sheetClass}
      />
      <path d={LOGS_FOLD_PATH} className={foldClass} />
      <rect x="7.7" y="9.45" width="8.6" height="1.8" rx="0.9" className={lineClass} />
      <rect x="7.7" y="12.55" width="8.6" height="1.8" rx="0.9" className={lineClass} />
      <rect x="7.7" y="15.65" width="5" height="1.8" rx="0.9" className={lineClass} />
    </svg>
  );
}

export function ConfigIcon({ isActive, className }: SideBarIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d={`${GEAR_OUTER}${CAT_HEAD_HOLE}`}
        fillRule="evenodd"
        className={
          isActive
            ? 'fill-[#6e8094] dark:max-[768px]:fill-[#8c9eb2] min-[769px]:fill-white'
            : 'fill-[#6e8094] dark:fill-[#8c9eb2]'
        }
      />
    </svg>
  );
}
