import type { Ref } from 'react';
import Svg, {
  Path,
  Rect,
  Text as T,
  G,
  Defs,
  LinearGradient,
  Stop,
  Circle,
  Image,
  ClipPath,
} from 'react-native-svg';
import { Dillo } from '@/components/brand/Logo';
import { brand, fonts } from '@/design/tokens';
import type { CardData } from '@/features/cards/stats';
export const heights = { Square: 1080, Portrait: 1350, Story: 1920 };
export type Format = keyof typeof heights;
const cream = '#F6FAEA',
  mint = '#B8E7CF';
function lines(text: string, limit: number) {
  const rows: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const last = rows.at(-1);
    if (last && last.length + word.length < limit) rows[rows.length - 1] = last + ' ' + word;
    else for (let i = 0; i < word.length; i += limit) rows.push(word.slice(i, i + limit));
  }
  return rows;
}
export function Artwork({
  data,
  photo,
  format,
  svgRef,
  loaded,
}: {
  data: CardData;
  photo?: string;
  format: Format;
  svgRef: Ref<Svg>;
  loaded: () => void;
}) {
  const h = heights[format];
  const story = format === 'Story';
  const inset = story ? 170 : 56;
  const top = inset + 80;
  const head = format === 'Square' ? 198 : story ? 388 : 274;
  const start = top + head + 24;
  const muscles = lines(data.muscles?.join('  ·  ') ?? '', 44);
  const foot = muscles.length ? 70 + muscles.length * 36 : 0;
  const rows = Math.ceil(data.stats.length / 2);
  const tile = (h - inset - start - foot + 16) / rows - 16;
  const title = lines(data.title, photo ? 16 : 22);
  const textWidth = photo ? 638 : 930;
  const titleSize = Math.min(
    96,
    ((head - 46) / Math.max(1, title.length)) * 0.93,
    textWidth / (Math.max(1, ...title.map((t) => t.length)) * 0.68),
  );
  const photoW = 296;
  return (
    <Svg ref={svgRef} width="100%" height="100%" viewBox={'0 0 1080 ' + h} accessible={false}>
      <Defs>
        <LinearGradient id="bg" x1="0%" x2="80%" y1="0%" y2="100%">
          <Stop offset="0" stopColor="#20634D" />
          <Stop offset="1" stopColor="#061E1B" />
        </LinearGradient>
        <ClipPath id="portrait">
          <Rect x={1024 - photoW} y={top} width={photoW} height={head} rx={36} />
        </ClipPath>
      </Defs>
      <Rect width={1080} height={h} fill="url(#bg)" />
      <Circle cx={900} cy={top + 36} r={270} fill="#82E7AF" opacity={0.08} />
      {Array.from({ length: 9 }, (_, i) => (
        <Path
          key={i}
          d={'M 380 -80 Q 390 ' + (top + 110 + i * 35) + ' 1180 ' + (top - 100 + i * 46)}
          fill="none"
          stroke={mint}
          strokeWidth={3}
          opacity={0.12}
        />
      ))}
      <G transform={'translate(56 ' + inset + ') scale(0.33)'}>
        <Dillo reverse />
      </G>
      <T x={125} y={inset + 42} fontFamily={fonts.display} fontSize={43} fill={cream}>
        FitDillo
      </T>
      {!!data.date && (
        <T
          x={1024}
          y={inset + 40}
          textAnchor="end"
          fontFamily={fonts.bodyMedium}
          fontSize={34}
          fill={cream}
        >
          {data.date}
        </T>
      )}
      {photo && (
        <Image
          href={{ uri: photo }}
          x={1024 - photoW}
          y={top}
          width={photoW}
          height={head}
          preserveAspectRatio="xMidYMid slice"
          clipPath="url(#portrait)"
          onLoad={loaded}
        />
      )}
      <T
        x={56}
        y={top + (head - titleSize * title.length) / 2 - 4}
        fontFamily={fonts.heading}
        fontSize={28}
        fill={brand.mango}
        letterSpacing={4}
      >
        {data.kind === 'Workout' ? 'WORKOUT COMPLETE' : 'PROGRESS LOG'}
      </T>
      {title.map((line, i) => (
        <T
          key={i}
          x={52}
          y={top + (head - titleSize * title.length) / 2 + 8 + (i + 1) * titleSize}
          fontFamily={fonts.display}
          fontSize={titleSize}
          fill={cream}
        >
          {line}
        </T>
      ))}
      {data.stats.map((m, i) => {
        const w = i === data.stats.length - 1 && i % 2 === 0 ? 968 : 476;
        const x = 56 + (i % 2) * 492,
          y = start + Math.floor(i / 2) * (tile + 16);
        const first = i === 0,
          ink = first ? brand.pine : cream;
        const size = Math.min(first ? 110 : 94, tile * 0.43, (w - 64) / (0.65 * m.value.length));
        const base = tile * 0.5 + (size - 32) * 0.42 - (m.fraction === undefined ? 0 : 8);
        return (
          <G key={m.label} transform={'translate(' + x + ' ' + y + ')'}>
            <Rect
              width={w}
              height={tile}
              rx={32}
              fill={first ? brand.mango : cream}
              fillOpacity={first ? 1 : 0.095}
              stroke={cream}
              strokeOpacity={0.19}
              strokeWidth={2}
            />
            <T x={30} y={base} fontSize={size} fontFamily={fonts.display} fill={ink}>
              {m.value}
            </T>
            <T
              x={32}
              y={base + 34}
              fontSize={28}
              fontFamily={fonts.bodyMedium}
              fill={first ? brand.pine : mint}
            >
              {m.label}
            </T>
            {m.fraction !== undefined && (
              <>
                <Rect
                  x={32}
                  y={tile - 17}
                  width={w - 64}
                  height={6}
                  rx={3}
                  fill={ink}
                  opacity={0.22}
                />
                <Rect
                  x={32}
                  y={tile - 17}
                  width={(w - 64) * Math.min(1, m.fraction)}
                  height={6}
                  rx={3}
                  fill={first ? brand.pine : brand.mango}
                />
              </>
            )}
          </G>
        );
      })}
      {muscles.length > 0 && (
        <G transform={'translate(56 ' + (h - inset - foot) + ')'}>
          <T y={48} fontSize={28} fontFamily={fonts.heading} fill={brand.mango}>
            PRIMARY MUSCLES
          </T>
          {muscles.map((line, i) => (
            <T key={i} y={90 + i * 36} fontFamily={fonts.bodyMedium} fontSize={31} fill={cream}>
              {line}
            </T>
          ))}
        </G>
      )}
    </Svg>
  );
}
