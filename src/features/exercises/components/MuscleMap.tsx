import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { AppText, Button, Chip } from '@/components/ui';
import { useTheme } from '@/design/theme';
import { neutralDetails, regions, silhouette, type Side } from '../anatomy';
import { MUSCLE_LABELS } from '../catalog';
import { MUSCLES, type Muscle } from '../types';

export function MuscleMap({
  primary,
  secondary = [],
  autoFocus = false,
}: {
  primary: Muscle[];
  secondary?: Muscle[];
  autoFocus?: boolean;
}) {
  const { name } = useTheme();
  const [selection, select] = useState<Muscle | null>(
    autoFocus ? (primary[0] ?? secondary[0] ?? null) : null,
  );
  const active = [...primary, ...secondary];
  const focus = selection && active.includes(selection) ? selection : null;
  if (!active.length) return null;
  const dark = name === 'dark';
  const main = dark ? '#77DEAF' : '#137250';
  const support = dark ? '#FFCB56' : '#E7A231';
  const toggle = (id: Muscle) => select(focus === id ? null : id);
  return (
    <View style={{ gap: 12 }} testID="muscle-map">
      <BodyDiagram
        focus={focus}
        toggle={toggle}
        fills={new Map(active.map((id) => [id, primary.includes(id) ? main : support]))}
      />
      {focus ? (
        <Button compact label="Show full body" onPress={() => select(null)} />
      ) : (
        <AppText tone="muted" variant="caption">
          Tap a highlighted area or muscle name to zoom in.
        </AppText>
      )}
      {[primary, secondary].map(
        (list, i) =>
          list.length > 0 && (
            <View key={i} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}>
                <View
                  style={{
                    height: 12,
                    width: 12,
                    borderRadius: i ? 2 : 6,
                    backgroundColor: i ? support : main,
                  }}
                />
                <AppText variant="labelStrong">{i ? 'Also works' : 'Main muscles'}</AppText>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {list.map((id) => (
                  <Chip
                    key={id}
                    label={MUSCLE_LABELS[id]}
                    selected={focus === id}
                    onPress={() => toggle(id)}
                    testID={'focus-' + id}
                  />
                ))}
              </View>
            </View>
          ),
      )}
    </View>
  );
}

export function BodyDiagram({
  focus,
  toggle,
  fills,
  miniature = false,
}: {
  focus: Muscle | null;
  toggle?: (id: Muscle) => void;
  miniature?: boolean;
  fills: ReadonlyMap<Muscle, string>;
}) {
  const { colors, name } = useTheme();
  const sides: Side[] = focus ? [regions[focus].side] : ['front', 'back'];
  const dark = name === 'dark';
  const plain = dark ? '#3C554B' : '#D7E3DB';
  const outline = dark ? '#17261F' : '#FFFFFF';
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: miniature ? 'transparent' : colors.surface,
        borderRadius: 16,
        paddingVertical: miniature ? 0 : 10,
      }}
    >
      {sides.map((side) => (
        <View key={side} style={{ flex: 1 }}>
          <Svg
            width="100%"
            height={miniature ? 48 : 225}
            viewBox={focus ? regions[focus].box.join(' ') : '0 0 120 240'}
            aria-hidden
          >
            {[false, true].map((mirror) => (
              <G
                key={String(mirror)}
                transform={mirror ? 'translate(120 0) scale(-1 1)' : undefined}
                strokeLinejoin="round"
                strokeWidth={0.85}
                stroke={outline}
                fill={plain}
              >
                <Path d={silhouette} stroke={plain} />
                <Path d={neutralDetails[side]} />
                {MUSCLES.filter((id) => regions[id].side === side).map((id) => (
                  <Path
                    key={id}
                    d={regions[id].path}
                    fill={fills.get(id) ?? plain}
                    stroke={focus === id ? colors.text : outline}
                    onPress={toggle && fills.has(id) ? () => toggle(id) : undefined}
                  />
                ))}
              </G>
            ))}
          </Svg>
          {!miniature && (
            <AppText variant="label" align="center">
              {side === 'front' ? 'Front' : 'Back'}
              {focus ? ' · ' + MUSCLE_LABELS[focus] : ''}
            </AppText>
          )}
        </View>
      ))}
    </View>
  );
}
