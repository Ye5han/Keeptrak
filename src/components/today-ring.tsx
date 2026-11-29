import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

import { fonts, useColors } from '@/lib/theme';

export type RingPart = { color: string; filled: boolean };

function arc(cx: number, cy: number, r: number, start: number, end: number): string {
  const p = (a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [x1, y1] = p(start);
  const [x2, y2] = p(end);
  const large = end - start > Math.PI ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

/** Today's ring: one segment per goal, in that goal's colour, solid once the goal moved today. */
export function TodayRing({ parts, size = 150 }: { parts: RingPart[]; size?: number }) {
  const colors = useColors();
  const stroke = size * 0.11;
  const r = (size - stroke) / 2 - 2;
  const c = size / 2;
  const done = parts.filter((p) => p.filled).length;
  const n = parts.length;
  const gap = n > 1 ? 0.32 : 0;
  const seg = (Math.PI * 2) / Math.max(n, 1);

  return (
    <Svg width={size} height={size} accessibilityLabel={`Today: ${done} of ${n} goals moved forward`}>
      <Circle cx={c} cy={c} r={r} stroke={colors.track} strokeWidth={stroke} fill="none" />
      {n === 1 ? (
        <Circle
          cx={c}
          cy={c}
          r={r}
          stroke={parts[0].color}
          strokeOpacity={parts[0].filled ? 1 : 0.25}
          strokeWidth={stroke}
          fill="none"
        />
      ) : (
        parts.map((p, i) => {
          const start = -Math.PI / 2 + i * seg + gap / 2;
          const end = start + seg - gap;
          return (
            <Path
              key={i}
              d={arc(c, c, r, start, end)}
              stroke={p.color}
              strokeOpacity={p.filled ? 1 : 0.25}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
            />
          );
        })
      )}
      <SvgText
        x={c}
        y={c + size * 0.04}
        textAnchor="middle"
        fontFamily={fonts.display}
        fontSize={size * 0.22}
        fill={colors.text}>
        {`${done}/${n}`}
      </SvgText>
      <SvgText
        x={c}
        y={c + size * 0.17}
        textAnchor="middle"
        fontFamily={fonts.heavy}
        fontSize={size * 0.08}
        fill={colors.muted}>
        {done === n && n > 0 ? 'all done' : 'today'}
      </SvgText>
    </Svg>
  );
}
