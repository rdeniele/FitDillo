import { QuickValues } from '@/components/QuickValues';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { DropIcon } from 'phosphor-react-native/src/icons/Drop';
import { AppText, Button, TextField, ErrorState } from '@/components/ui';
import { CheckIcon, ForkKnifeIcon, PencilSimpleIcon } from '@/components/ui/icons';
import { Meter, Reveal, SuccessNote } from '@/components/ui/Feedback';
import { useTheme } from '@/design/theme';
import { spacing, radius } from '@/design/tokens';

import {
  changeWater,
  goalsKey,
  readGoals,
  readWater,
  targetsFor,
  validGoals,
  waterKey,
  waterTotal,
  type GoalValues,
  type Targets,
} from '@/features/nutrition/goals';
import type { total } from '@/features/nutrition/log';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { hapticSuccess, hapticTick, hapticWarning } from '@/lib/haptics';
import { formatNumber, parseWholeNumber } from '@/lib/units';

const Arc = Animated.createAnimatedComponent(Circle);
const circumference = 2 * Math.PI * 23;
const names = { kcal: 'Energy', protein: 'Protein', carbs: 'Carbs', fat: 'Fat', waterMl: 'Water' };
const metrics = Object.keys(names) as (keyof GoalValues)[];
const unitFor = (key: keyof GoalValues) =>
  key === 'kcal' ? 'kcal' : key === 'waterMl' ? 'ml' : 'g';

function GoalRing({ amount, goal, water }: { amount: number; goal?: number; water?: boolean }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const fraction = goal ? Math.min(1, amount / goal) : 0;
  const current = useSharedValue(reduced ? fraction : 0);
  useEffect(() => {
    current.set(reduced ? fraction : withTiming(fraction, { duration: 400 }));
  }, [current, fraction, reduced]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: circumference * (1 - current.get()) }));
  const Icon = water ? DropIcon : ForkKnifeIcon;
  const label = water ? 'Water' : 'Energy';
  const unit = water ? 'ml' : 'kcal';
  return (
    <View
      style={styles.readout}
      accessible
      accessibilityLabel={
        label +
        ' ' +
        formatNumber(amount, 1) +
        (goal ? ' of ' + formatNumber(goal, 1) : '') +
        ' ' +
        unit +
        (fraction === 1 ? ', target reached' : '')
      }
    >
      <View style={styles.circle}>
        <Svg width={56} height={56} viewBox="0 0 56 56" style={StyleSheet.absoluteFill}>
          <Circle cx={28} cy={28} r={23} stroke={colors.border} strokeWidth={5} fill="none" />
          {!!fraction && (
            <Arc
              cx={28}
              cy={28}
              r={23}
              stroke={colors.accent}
              strokeWidth={5}
              fill="none"
              rotation={-90}
              origin="28,28"
              strokeLinecap="round"
              strokeDasharray={[circumference, circumference]}
              animatedProps={props}
            />
          )}
        </Svg>
        {fraction === 1 ? (
          <Reveal kind="success">
            <CheckIcon weight="bold" color={colors.accent} size={22} />
          </Reveal>
        ) : (
          <Icon color={colors.accent} size={22} />
        )}
      </View>
      <View style={{ flexShrink: 1 }}>
        <AppText variant="label" tone="muted">
          {label}
        </AppText>
        <AppText variant="heading" tabular>
          {formatNumber(amount, 0)}
        </AppText>
        <AppText variant="caption" tone="muted">
          {goal ? 'of ' + formatNumber(goal, 1) + ' ' : ''}
          {unit}
        </AppText>
      </View>
    </View>
  );
}

function EditGoals({
  initial,
  plan,
  close,
}: {
  initial: GoalValues;
  plan?: Targets;
  close: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const valid = validGoals(draft.kcal, draft.protein, draft);
  async function save() {
    setBusy(true);
    setError(false);
    try {
      await useSettingsStore.getState().set(goalsKey, JSON.stringify(draft));
      hapticTick();
      close();
    } catch {
      setError(true);
      hapticWarning();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Reveal>
      <View style={{ gap: spacing.md }}>
        <AppText variant="heading">Daily targets</AppText>
        <AppText tone="muted">
          Changes apply to every day. Leave a field blank to use your accepted plan or clear that
          target if you have no plan.
        </AppText>
        {metrics.map((key) => (
          <TextField
            key={key}
            label={names[key] + ' (' + unitFor(key) + ')'}
            keyboardType={key === 'waterMl' ? 'number-pad' : 'decimal-pad'}
            value={draft[key]}
            editable={!busy}
            placeholder={plan?.[key] ? 'Plan · ' + plan[key] : 'Optional'}
            onChangeText={(value) => setDraft({ ...draft, [key]: value })}
          />
        ))}
        {!valid && (
          <AppText tone="danger" accessibilityRole="alert">
            Use positive numbers or leave blank. For water enter whole milliliters up to 5,000.
          </AppText>
        )}
        <AppText variant="caption" tone="muted">
          Drink throughout the day. Follow your clinician’s advice if you have fluid restrictions.
        </AppText>
        {error && <ErrorState message="Could not save targets. Try again." />}
        <Button
          label="Save targets"
          variant="primary"
          loading={busy}
          disabled={!valid}
          onPress={save}
        />
        <Button label="Cancel" disabled={busy} onPress={close} />
      </View>
    </Reveal>
  );
}

export function DailyGoals({
  totals,
  date,
  addFood,
  plan,
}: {
  totals: ReturnType<typeof total>;
  date: string;
  addFood: () => void;
  plan?: Targets;
}) {
  const { colors } = useTheme();

  const saved = readGoals(useSettingsStore((s) => s.settings[goalsKey]));
  const targets = targetsFor(saved, plan);
  const key = waterKey(date);
  const log = readWater(useSettingsStore((s) => s.settings[key]));
  const water = waterTotal(log ?? []);
  const [editing, edit] = useState(false);
  const [expanded, expand] = useState(false);
  const [custom, customize] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState('');
  const [undoLog, remember] = useState<string>();
  const saving = useRef(false);
  const quantity = parseWholeNumber(custom);
  const valid = quantity !== null && quantity > 0 && quantity <= 2000;
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(''), 2600);
    return () => clearTimeout(timeout);
  }, [notice]);
  async function update(amount: number | 'undo') {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError(false);
    try {
      const store = useSettingsStore.getState();
      const next = changeWater(store.settings[key], amount);
      await store.set(key, JSON.stringify(next));
      remember(amount === 'undo' ? undefined : key + JSON.stringify(next));
      const ml = waterTotal(next);
      const reached = targets.waterMl && water < targets.waterMl && ml >= targets.waterMl;
      if (reached) hapticSuccess();
      else hapticTick();
      setNotice(
        reached
          ? 'Water target reached'
          : amount === 'undo'
            ? 'Last drink removed'
            : formatNumber(ml, 0) + ' ml logged',
      );
      customize('');
    } catch {
      setError(true);
      hapticWarning();
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }
  if (editing) return <EditGoals initial={saved} plan={plan} close={() => edit(false)} />;
  return (
    <View style={{ gap: spacing.md }}>
      <View style={[styles.summary, { backgroundColor: colors.surface }]}>
        <View style={styles.row}>
          <GoalRing amount={totals.kcal} goal={targets.kcal} />
          {log && <GoalRing amount={water} goal={targets.waterMl} water />}
        </View>
        <View style={styles.row}>
          {(['protein', 'carbs', 'fat'] as const).map((key) => {
            const goal = targets[key];
            return (
              <View style={styles.macro} key={key}>
                <AppText tone="muted" variant="label">
                  {names[key]}
                </AppText>
                <AppText variant="labelStrong" tabular>
                  {formatNumber(totals[key], 1)}
                  {goal ? ' / ' + formatNumber(goal, 1) : ''} g
                </AppText>
                {goal && <Meter label={names[key] + ' target'} fraction={totals[key] / goal} />}
              </View>
            );
          })}
        </View>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <AppText variant="caption" tone="muted">
            Fiber · {totals.fiberUnknown ? 'Incomplete' : formatNumber(totals.fiber, 1) + ' g'}
          </AppText>
          <Button
            compact
            variant="ghost"
            label={Object.keys(targets).length ? 'Edit targets' : 'Set targets'}
            icon={<PencilSimpleIcon color={colors.accent} size={18} />}
            onPress={() => edit(true)}
          />
        </View>
      </View>
      <View style={styles.row}>
        <Button
          compact
          style={styles.quick}
          variant="primary"
          label="Add food"
          icon={<ForkKnifeIcon color={colors.onHighlight} size={20} />}
          onPress={addFood}
        />
        {log && (
          <Button
            compact
            style={styles.quick}
            label="+250 ml"
            accessibilityLabel="Add 250 ml of water"
            icon={<DropIcon color={colors.accent} size={20} />}
            disabled={busy}
            onPress={() => update(250)}
          />
        )}
      </View>
      {!log ? (
        <ErrorState message="Water history could not be read for this day." />
      ) : (
        <View style={styles.row}>
          <Button
            compact
            variant="ghost"
            label={expanded ? 'Close' : 'Other amount'}
            disabled={busy}
            onPress={() => expand(!expanded)}
          />
          {log.length > 0 && !notice && (
            <Button
              compact
              variant="ghost"
              label={'Undo ' + log[log.length - 1] + ' ml'}
              disabled={busy}
              onPress={() => update('undo')}
            />
          )}
        </View>
      )}
      {expanded && (
        <Reveal>
          <View style={{ gap: spacing.sm }}>
            <QuickValues
              value={quantity}
              choices={[150, 200, 330, 500, 750, 1000]}
              format={(n) => n + ' ml'}
              label="Water"
              onPick={(n) => customize(String(n))}
            />
            <TextField
              label="Water (ml)"
              keyboardType="number-pad"
              value={custom}
              onChangeText={customize}
              editable={!busy}
              error={custom && !valid ? 'Enter 1–2,000 ml.' : undefined}
            />
            <Button
              label="Log water"
              disabled={!valid || busy}
              onPress={() => {
                if (valid) void update(quantity);
              }}
            />
          </View>
        </Reveal>
      )}
      {notice && (
        <SuccessNote
          label={notice}
          undo={
            !busy && undoLog === key + JSON.stringify(log) ? () => void update('undo') : undefined
          }
        />
      )}
      {error && <ErrorState message="Could not update your water log. Try again." />}
    </View>
  );
}
const styles = StyleSheet.create({
  summary: { padding: spacing.md, gap: spacing.md, borderRadius: radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  readout: {
    flexGrow: 1,
    flexBasis: 128,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  circle: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  macro: { flexGrow: 1, flexBasis: 80, gap: spacing.xs },
  quick: { flexGrow: 1, flexBasis: 132 },
});
