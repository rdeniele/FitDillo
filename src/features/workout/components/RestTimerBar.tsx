import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { useStyles } from '@/design/theme';
import { radius, spacing, type Theme } from '@/design/tokens';
import { hapticSuccess } from '@/lib/haptics';
import { formatClock } from '@/lib/time';

import { useActiveWorkoutStore } from '../activeWorkoutStore';
import { useNow } from '../hooks';

/**
 * Counts down the rest between sets. Shown only while resting. It is driven by an end
 * timestamp rather than a running counter, so it stays correct if the app is closed or
 * the phone sleeps. It does not alert while the app is in the background yet
 * (see docs/KNOWN_ISSUES.md).
 */
export function RestTimerBar() {
  const styles = useStyles(createStyles);
  const restEndsAt = useActiveWorkoutStore((state) => state.workout?.restEndsAt ?? null);
  const restTotalS = useActiveWorkoutStore((state) => state.workout?.restTotalS ?? null);
  const resting = restEndsAt !== null;
  const now = useNow(resting, 250);
  const remainingMs = resting ? Math.max(0, restEndsAt - now) : 0;
  const finished = resting && remainingMs === 0;

  useEffect(() => {
    if (!finished) return;
    hapticSuccess();
    useActiveWorkoutStore.getState().skipRest();
  }, [finished]);

  if (!resting || restTotalS === null) return null;
  const { adjustRest, skipRest } = useActiveWorkoutStore.getState();
  const progress = Math.min(1, remainingMs / (restTotalS * 1000));

  return (
    <View style={styles.bar} testID="rest-timer">
      <View style={styles.track}>
        {/* Out of flow and childless, so animating its width re-lays-out nothing else. */}
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <View style={styles.readout}>
          <AppText variant="caption" tone="muted">
            Rest
          </AppText>
          <AppText
            variant="title"
            tabular
            accessibilityLabel={`Rest remaining ${formatClock(remainingMs)}`}
          >
            {/* Round up so the display reaches 00:00 exactly when the rest ends. */}
            {formatClock(Math.ceil(remainingMs / 1000) * 1000)}
          </AppText>
        </View>
        <Button label="−15 s" onPress={() => adjustRest(-15)} compact />
        <Button label="+15 s" onPress={() => adjustRest(15)} compact />
        <Button label="Skip" variant="ghost" onPress={skipRest} compact testID="rest-skip" />
      </View>
    </View>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    bar: { gap: spacing.sm },
    track: {
      height: 4,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceMuted,
      overflow: 'hidden',
    },
    fill: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      borderRadius: radius.full,
      backgroundColor: colors.accent,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    readout: { flex: 1 },
  });
