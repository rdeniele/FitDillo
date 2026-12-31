import { createElement, useMemo, useState } from 'react';
import { View } from 'react-native';
import { AppText, Button, Chip, IconButton, TextField, ActionSheet } from '@/components/ui';
import { Reveal } from '@/components/ui/Feedback';
import {
  PlusIcon,
  MinusIcon,
  HandPalmIcon,
  BowlFoodIcon,
  CookieIcon,
  CoffeeIcon,
  ScalesIcon,
  HandFistIcon,
  ForkKnifeIcon,
} from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { hapticTick } from '@/lib/haptics';
import { parseDecimal, formatNumber } from '@/lib/units';
import type { Food } from '@/features/nutrition/log';
import {
  gram,
  unitsFor,
  portionMass,
  type Selection,
  type Unit,
} from '@/features/nutrition/measures';

function symbol(label: string) {
  if (/palm|thumb|hand/i.test(label)) return HandPalmIcon;
  if (/fist/i.test(label)) return HandFistIcon;
  if (/bowl|ladle/i.test(label)) return BowlFoodIcon;
  if (/cup|mug|glass/i.test(label)) return CoffeeIcon;
  if (/piece|cookie|square|bar\b/i.test(label)) return CookieIcon;
  if (/gram|pound|ounce/i.test(label)) return ScalesIcon;
  return ForkKnifeIcon;
}
function PortionVisual({ label, quantity }: { label: string; quantity: number }) {
  const { colors } = useTheme();
  const pieces = Math.min(6, Math.ceil(quantity));
  if (!pieces || weights.some((w) => w.label === label)) return null;
  return (
    <View
      accessible={false}
      aria-hidden
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
    >
      {Array.from({ length: pieces }, (_, i) => {
        const fill = Math.min(1, quantity - i);
        return (
          <Reveal key={label + i} kind="success">
            <View style={{ width: 28, height: 28 }}>
              {createElement(symbol(label), { size: 28, weight: 'light', color: colors.textMuted })}
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: fill * 28,
                  overflow: 'hidden',
                }}
              >
                {createElement(symbol(label), { size: 28, weight: 'fill', color: colors.accent })}
              </View>
            </View>
          </Reveal>
        );
      })}
      {quantity > 6 && <AppText tone="accent">+{formatNumber(quantity - 6, 3)}</AppText>}
    </View>
  );
}
const weights = [gram, { label: 'Ounce', grams: 28.3495 }, { label: 'Pound', grams: 453.592 }];
export function Portions({
  food,
  value,
  change,
}: {
  food: Food;
  value: Selection;
  change: (next: Selection) => void;
}) {
  const { colors } = useTheme();
  const [sheet, show] = useState(false);
  const [advanced, toggle] = useState(false);
  const [pack, setPack] = useState('');
  const [pieces, setPieces] = useState('');
  const [cup, setCup] = useState('');
  const options = useMemo(() => unitsFor(food, parseDecimal(cup) ?? undefined), [food, cup]);
  const { unit, count } = value;
  const n = parseDecimal(count) ?? 0;
  const mass = portionMass(value);
  const packageWeight = parseDecimal(pack);
  const parts = parseDecimal(pieces);
  const perPiece = packageWeight && parts && Number.isInteger(parts) ? packageWeight / parts : 0;
  const custom: Unit[] =
    perPiece >= 0.001 && perPiece <= 100000
      ? [{ label: 'Piece from pack', grams: perPiece, approx: true }]
      : [];
  const alternatives: Unit[] = options.length
    ? []
    : [
        { label: 'Tiny piece · 5 g', grams: 5, approx: true },
        { label: 'Small bite · 15 g', grams: 15, approx: true },
        { label: 'Large bite · 30 g', grams: 30, approx: true },
      ];
  const all = [...custom, ...options, ...alternatives, ...weights].filter(
    (o, i, list) => list.findIndex((x) => x.label === o.label && x.grams === o.grams) === i,
  );
  if (!all.some((u) => u.label === unit.label)) all.unshift(unit);

  function select(next: Unit) {
    hapticTick();
    const weight = weights.includes(next);
    change({
      unit: next,
      count: weight
        ? mass
          ? String(Number((mass / next.grams).toFixed(3)))
          : ''
        : weights.some((w) => w.label === unit.label) || !n
          ? '1'
          : count,
    });
  }
  function step(delta: number) {
    hapticTick();
    change({ unit, count: String(Number((n + delta).toFixed(3))) });
  }
  return (
    <View style={{ gap: 12 }}>
      <AppText variant="heading">How much did you eat?</AppText>
      <View
        style={{ backgroundColor: colors.surfaceMuted, borderRadius: 16, padding: 16, gap: 12 }}
      >
        <Reveal key={unit.label} kind="success">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {createElement(symbol(unit.label), {
              size: 32,
              color: colors.accent,
              weight: 'duotone',
            })}
            <AppText variant="bodyStrong" style={{ flex: 1 }}>
              {unit.label}
            </AppText>
          </View>
        </Reveal>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconButton
            label="Decrease quantity"
            icon={MinusIcon}
            onPress={() => step(-1)}
            disabled={n <= 1}
            tone="accent"
          />
          <View style={{ flex: 1 }}>
            <TextField
              label="Quantity"
              value={count}
              keyboardType="decimal-pad"
              onChangeText={(v) => change({ unit, count: v })}
            />
          </View>
          <IconButton
            label="Increase quantity"
            icon={PlusIcon}
            onPress={() => step(1)}
            tone="accent"
          />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {['0.25', '0.5', '1', '1.5', '2', '3'].map((v, i) => (
            <Chip
              key={v}
              label={['¼', '½', '1', '1½', '2', '3'][i]!}
              selected={n === Number(v)}
              onPress={() => {
                hapticTick();
                change({ unit, count: v });
              }}
            />
          ))}
        </View>
        <PortionVisual label={unit.label} quantity={n} />
        {mass && (
          <Reveal key={mass} kind="success">
            <AppText variant="bodyStrong" tone="accent" accessibilityLiveRegion="polite">
              {unit.approx ? '≈ ' : ''}
              {formatNumber((mass * food.kcal) / 100, 1)} kcal · {formatNumber(mass, 2)} g
            </AppText>
          </Reveal>
        )}
        {unit.approx && (
          <AppText variant="caption" tone="muted">
            Estimate only. Sizes vary.{' '}
            {unit.label.startsWith('Palm')
              ? 'Use the size and thickness of your palm without fingers.'
              : unit.label.includes('bowl')
                ? 'Small, medium and large bowls hold about 1, 1½ and 2 cups.'
                : 'Use the pack label for a closer match.'}
          </AppText>
        )}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(options.length ? options : alternatives)
          .filter((o) => o.label.length <= 22)
          .slice(0, 3)
          .map((o) => (
            <Chip
              key={o.label}
              label={o.label}
              selected={unit.label === o.label && unit.grams === o.grams}
              onPress={() => select(o)}
            />
          ))}
      </View>
      {!options.length && (
        <AppText tone="muted">
          No serving size listed. Choose a visual estimate or use the package label.
        </AppText>
      )}
      <Button label="Change measure" onPress={() => show(true)} />
      <ActionSheet
        visible={sheet}
        title="Choose a measure"
        onClose={() => show(false)}
        actions={all.map((o) => ({
          label: o.label + ' · ' + (o.approx ? '≈ ' : '') + formatNumber(o.grams, 3) + ' g',
          icon: symbol(o.label),
          selected: unit.label === o.label && unit.grams === o.grams,
          onPress: () => select(o),
        }))}
      />
      <Button
        variant="ghost"
        label={advanced ? 'Hide package details' : 'Use pack size or cup weight'}
        onPress={() => toggle(!advanced)}
      />
      {advanced && (
        <View style={{ gap: 12 }}>
          <AppText>
            Enter the package weight and how many equal pieces it contains. We’ll calculate each
            piece.
          </AppText>
          <TextField
            label="Net weight on pack (g)"
            keyboardType="decimal-pad"
            value={pack}
            onChangeText={setPack}
          />
          <TextField
            label="Pieces in pack"
            keyboardType="number-pad"
            value={pieces}
            onChangeText={setPieces}
          />
          <Button
            label="Use pieces from pack"
            disabled={!custom.length}
            onPress={() => {
              select(custom[0]!);
              toggle(false);
            }}
          />
          <TextField
            label="Weight of one cup from label (g)"
            keyboardType="decimal-pad"
            value={cup}
            onChangeText={setCup}
          />
          <Button
            label="Use cup and bowl sizes"
            disabled={!parseDecimal(cup) || Number(cup.replace(',', '.')) > 100000}
            onPress={() => {
              toggle(false);
              show(true);
            }}
          />
        </View>
      )}
    </View>
  );
}
