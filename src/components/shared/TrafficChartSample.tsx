import { useId } from 'react';

import { chartStyles } from '~/misc/chart';

const DOWN_LINE = 'M 0 11 C 10 12, 16 4, 24 8 S 38 14, 46 9 S 58 6, 70 10';
const DOWN_AREA = `${DOWN_LINE} L 70 30 L 0 30 Z`;
const UP_LINE = 'M 0 24 C 10 21, 16 17, 24 20 S 38 11, 46 16 S 58 24, 70 19';
const UP_AREA = `${UP_LINE} L 70 30 L 0 30 Z`;

export default function TrafficChartSample({ id }: { id: number }) {
  const uid = useId();
  const style = chartStyles[id] || chartStyles[0];
  const downGradId = `${uid}-down`;
  const upGradId = `${uid}-up`;

  return (
    <div style={{ width: 80, height: 40, padding: 5 }}>
      <svg
        width="70"
        height="30"
        viewBox="0 0 70 30"
        style={{ display: 'block', overflow: 'visible' }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={downGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={style.down.borderColor} stopOpacity={0.34} />
            <stop offset="100%" stopColor={style.down.borderColor} stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id={upGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={style.up.borderColor} stopOpacity={0.3} />
            <stop offset="100%" stopColor={style.up.borderColor} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <path d={DOWN_AREA} fill={`url(#${downGradId})`} />
        <path
          d={DOWN_LINE}
          fill="none"
          stroke={style.down.borderColor}
          strokeWidth={1.75}
          strokeLinecap="round"
        />
        <path d={UP_AREA} fill={`url(#${upGradId})`} />
        <path
          d={UP_LINE}
          fill="none"
          stroke={style.up.borderColor}
          strokeWidth={1.75}
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
