import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { brand } from '@/design/tokens';

const HILL_LINES = [0, 1, 2, 3, 4];
const PLATE_POSITIONS = [214, 230, 299, 315];
const KNURL_MARKS = [0, 1, 2, 3, 4, 5, 6];

/**
 * The single illustrated surface on Today: a loaded barbell resting on rolling hills
 * under a mango sun. Original artwork. Decorative: wrap it in a view with `aria-hidden`
 * so screen readers skip it. It is anchored to the top right, which keeps the barbell
 * clear of content placed along the bottom edge.
 */
export function TrainingScene() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 206" preserveAspectRatio="xMaxYMin slice">
      <Rect width={360} height={206} fill={brand.pine} />
      <Circle cx={287} cy={72} r={46} fill={brand.mango} />
      <Path d="M210 61h52l-9 -3h-22z M302 45h52l-17 -4h-21z" fill="#FFE6A5" />
      <Path d="M100 138L219 85L232 87L262 69L289 86L332 56L360 69V206H0Z" fill="#639D78" />
      <Path d="M106 150L225 101L263 70L250 92L285 86L310 101L360 78V206H0Z" fill="#347B60" />
      <Path d="M0 148Q111 149 192 118T360 104V206H0Z" fill="#225B47" />
      <Path d="M0 163Q160 143 233 133T360 129V206H0Z" fill="#12382F" />
      {HILL_LINES.map((line) => (
        <Path
          key={line}
          d={`M175 ${150 + line * 7} Q220 ${129 + line * 6} 298 ${141 + line * 6} T370 ${135 + line * 7}`}
          stroke="#437865"
          fill="none"
        />
      ))}
      <Ellipse cx={276} cy={143} rx={76} ry={9} fill="#09271F" />
      <G transform="rotate(-26 274 107)">
        <Rect x={216} y={99} width={116} height={16} fill="#89A79C" />
        <Rect x={216} y={100} width={116} height={5} fill="#ECF4DC" />
        {PLATE_POSITIONS.map((x, index) => (
          <G key={x}>
            <Rect x={x} y={72} width={16} height={70} fill="#071F1C" />
            <Ellipse
              cx={x}
              cy={107}
              rx={14}
              ry={35}
              fill="#092722"
              stroke="#7BA893"
              strokeWidth={1.5}
            />
            <Ellipse
              cx={x + 13}
              cy={107}
              rx={14}
              ry={35}
              fill="#326453"
              stroke="#99C2A4"
              strokeWidth={1.4}
            />
            <Ellipse cx={x + 14} cy={107} rx={10} ry={27} fill="#122F28" stroke="#092722" />
            {index === PLATE_POSITIONS.length - 1 && (
              <Ellipse cx={x + 16} cy={107} rx={5} ry={11} fill={brand.mango} />
            )}
          </G>
        ))}
        <Rect x={254} y={100} width={31} height={14} fill="#547369" />
        {KNURL_MARKS.map((mark) => (
          <Path key={mark} d={`M${256 + mark * 4} 101l-2 10`} stroke="#B6D1BA" />
        ))}
      </G>
    </Svg>
  );
}
