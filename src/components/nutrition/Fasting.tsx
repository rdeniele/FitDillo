import { useState } from 'react';
import { View } from 'react-native';
import { AppText, Button, Chip, ListRow } from '@/components/ui';
import { Meter, Reveal } from '@/components/ui/Feedback';
import { TimerIcon, ForkKnifeIcon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { radius } from '@/design/tokens';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { useFoodClock } from '@/features/nutrition/day';
import {
  minutes,
  cutoffKey,
  windowKey,
  windowLabel,
  clockText,
  windowProgress,
  readWindow,
} from '@/features/nutrition/timing';
import { hapticTick, hapticSuccess, hapticWarning } from '@/lib/haptics';
import { ClockPicker } from './ClockPicker';

export function FastingSummary() {
  const interval = readWindow(useSettingsStore((s) => s.settings[windowKey]));
  return interval ? <WindowTimer {...interval} /> : null;
}
function WindowTimer({ from, until }: { from: string; until: string }) {
  const { colors } = useTheme();
  const now = useFoodClock();
  const { fasting, fraction, remaining } = windowProgress(now, { from, until });
  const label = fasting ? 'Fasting window' : 'Eating window';
  const Icon = fasting ? TimerIcon : ForkKnifeIcon;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <Icon size={24} color={colors.accent} />
        <AppText variant="bodyStrong" style={{ flexGrow: 1 }}>
          {label}
        </AppText>
        <AppText variant="labelStrong" tabular>
          {Math.floor(remaining / 60)} h {remaining % 60} min left
        </AppText>
      </View>
      <Meter label={label} fraction={fraction} />
      <AppText variant="caption" tone="muted">
        {fasting ? 'Eating window' : 'Fasting window'} begins at {fasting ? until : from}
      </AppText>
    </View>
  );
}

export function Fasting() {
  const { colors } = useTheme();
  const raw = useSettingsStore((s) => s.settings[windowKey]);
  const reset = useSettingsStore((s) => s.settings[cutoffKey] ?? '00:00');
  const [panel, open] = useState<'fast' | 'day'>();
  const interval = readWindow(raw);
  return (
    <View style={{ gap: 8, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16 }}>
      <FastingSummary />
      <ListRow
        title={interval ? 'Edit fasting window' : 'Intermittent fasting'}
        subtitle={interval ? interval.from + ' – ' + interval.until : 'Off · Optional daily timer'}
        onPress={() => open(panel === 'fast' ? undefined : 'fast')}
      />
      {panel === 'fast' && (
        <Editor fast interval={interval} reset={reset} close={() => open(undefined)} />
      )}
      <ListRow
        title="Food day starts"
        subtitle={reset}
        onPress={() => open(panel === 'day' ? undefined : 'day')}
      />
      {panel === 'day' && <Editor fast={false} reset={reset} close={() => open(undefined)} />}
    </View>
  );
}

function Editor({
  fast,
  interval,
  reset,
  close,
}: {
  fast: boolean;
  interval?: { from: string; until: string };
  reset: string;
  close: () => void;
}) {
  const [from, start] = useState(
    fast ? (interval?.from ?? '20:00') : minutes(reset) === null ? '00:00' : reset,
  );
  const [until, end] = useState(interval?.until ?? '08:00');
  const [pending, busy] = useState(false);
  const [error, fail] = useState(false);
  const [preset, pick] = useState<number | undefined>(
    fast ? [12, 14, 16].find((n) => clockText(minutes(from)! + n * 60) === until) : undefined,
  );
  async function save(value: string) {
    if (pending) return;
    busy(true);
    fail(false);
    try {
      await useSettingsStore.getState().set(fast ? windowKey : cutoffKey, value);
      hapticSuccess();
      close();
    } catch {
      busy(false);
      fail(true);
      hapticWarning();
    }
  }
  return (
    <Reveal>
      <View style={{ gap: 12 }} pointerEvents={pending ? 'none' : 'auto'}>
        <AppText tone="muted" variant="label">
          {fast
            ? 'Fasting hours / eating hours. This timer follows the clock. You can always log meals.'
            : 'Choose when a new diary day begins. Existing logs keep their dates.'}
        </AppText>
        {fast && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[12, 14, 16].map((n) => (
              <Chip
                key={n}
                label={n + ' / ' + (24 - n)}
                selected={preset === n}
                onPress={() => {
                  pick(n);
                  end(clockText(minutes(from)! + n * 60));
                  hapticTick();
                }}
              />
            ))}
          </View>
        )}
        <ClockPicker
          label={fast ? 'Fast begins' : 'New day'}
          value={from}
          change={(v) => {
            start(v);
            if (preset) end(clockText(minutes(v)! + preset * 60));
          }}
        />
        {fast && (
          <>
            <ClockPicker
              label="Eating begins"
              value={until}
              change={(v) => {
                pick(undefined);
                end(v);
              }}
            />
            {from === until ? (
              <AppText tone="danger">Choose two different times.</AppText>
            ) : (
              <>
                <AppText variant="caption">Fast · {windowLabel(from, until)}</AppText>
                <AppText variant="caption">Eat · {windowLabel(until, from)}</AppText>
              </>
            )}
          </>
        )}
        {error && (
          <AppText tone="danger" accessibilityRole="alert">
            Could not save this time. Try again.
          </AppText>
        )}
        <Button
          label={fast ? 'Save fasting window' : 'Save start time'}
          variant="primary"
          disabled={pending || (fast && from === until)}
          onPress={() => void save(fast ? from + '|' + until : from)}
        />
        {fast && interval && (
          <Button label="Turn off fasting" disabled={pending} onPress={() => void save('')} />
        )}
        <Button label="Cancel" variant="ghost" disabled={pending} onPress={close} />
      </View>
    </Reveal>
  );
}
