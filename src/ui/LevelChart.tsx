import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { colors } from '@/theme/tokens';

export type ChartPoint = { level: number; result?: 'W' | 'L'; date?: string };

/** Last matches as a line, no box. The last point is now. */
export function LevelChart({ points, width = 350, height = 146 }: { points: ChartPoint[]; width?: number; height?: number }) {
  const lv = points.map((p) => p.level);
  const min = Math.min(...lv) - 0.03, max = Math.max(...lv) + 0.03;
  // More room on the right, so the last date fits centred under its point like the others.
  const left = 8, right = 26;
  const step = (width - left - right) / (points.length - 1);
  const x = (i: number) => left + i * step;
  const y = (l: number) => 110 - ((l - min) / (max - min)) * 90;
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
      <Line x1={0} y1={120} x2={width} y2={120} stroke={colors.hairline} />
      <Polyline points={points.map((p, i) => `${x(i)},${y(p.level)}`).join(' ')} fill="none" stroke={colors.lime} strokeWidth={2} />
      {points.map((p, i) => {
        const last = i === points.length - 1;
        const stroke = p.result === 'W' || last ? colors.lime : p.result === 'L' ? colors.loss : colors.muted;
        return <Circle key={i} cx={x(i)} cy={y(p.level)} r={last ? 5 : 4} fill={last ? colors.lime : colors.bg} stroke={stroke} strokeWidth={2} />;
      })}
      {points.map((p, i) => p.date ? (
        <SvgText key={`t${i}`} x={x(i)} y={138} fill={colors.muted} fontSize={10} fontFamily="Inter_400Regular" textAnchor="middle">{`${p.result} ${p.date}`}</SvgText>
      ) : null)}
    </Svg>
  );
}
