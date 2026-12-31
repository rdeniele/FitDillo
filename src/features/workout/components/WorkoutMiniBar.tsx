import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { ActionSheet, AppText, Button, IconButton, PressableScale } from '@/components/ui';
import { Meter, Reveal } from '@/components/ui/Feedback';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  PlayIcon,
  TrashIcon,
  XIcon,
} from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { maxContentWidth, spacing } from '@/design/tokens';
import { hapticSuccess, hapticTick, hapticWarning } from '@/lib/haptics';
import { formatClock } from '@/lib/time';
import { useActiveWorkoutStore } from '../activeWorkoutStore';
import { elapsedMs } from '../engine';
import { useNow } from '../hooks';
import { sessionProgress } from '../sessionProgress';
import type { Workout } from '../types';
import { clearEndedRestAlert } from './RestAlerts';

function SessionClock({ workout }: { workout: Workout }) {
  const paused = workout.pausedAt !== null;
  const now = useNow(!paused || workout.restEndsAt !== null);
  const remaining =
    workout.restEndsAt === null ? null : Math.ceil((workout.restEndsAt - now) / 1000);
  useEffect(() => {
    if (remaining === null || remaining > 0) return;
    const active = useActiveWorkoutStore.getState();
    if (active.workout?.id === workout.id && active.workout.restEndsAt === workout.restEndsAt) {
      active.skipRest();
      hapticSuccess();
    }
  }, [remaining, workout.id, workout.restEndsAt]);
  return (
    <View style={styles.time}>
      <AppText variant="labelStrong" tone="accent" tabular>
        {formatClock(elapsedMs(workout, now))}
      </AppText>
      {paused && <AppText variant="caption">Paused</AppText>}
      {remaining !== null && remaining > 0 && (
        <AppText variant="caption" tabular>
          Rest {formatClock(remaining * 1000)}
        </AppText>
      )}
    </View>
  );
}

/** Only subscribe while the tab navigator is on top. Avoid a second clock during logging. */
export function WorkoutMiniBar() {
  const focused = useIsFocused();
  const id = useActiveWorkoutStore((s) => s.workout?.id);
  return focused && id ? <Session key={id} /> : null;
}

function Session() {
  const { colors } = useTheme();
  const { height, fontScale } = useWindowDimensions();
  const router = useRouter();
  const workout = useActiveWorkoutStore((s) => s.workout);
  const error = useActiveWorkoutStore((s) => s.saveError);
  const [expanded, expand] = useState(height >= 610);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const ending = useRef(false);
  const reduced = useReducedMotion();
  if (!workout) return null;
  const { completed, total, current } = sessionProgress(workout);
  const pending = total - completed;
  function open() {
    if (!ending.current) router.navigate('/workout/active');
  }
  async function end(discard: boolean) {
    const state = useActiveWorkoutStore.getState();
    if (ending.current || !state.workout || state.workout !== workout) return;
    ending.current = true;
    setBusy(true);
    try {
      if (discard) {
        await state.discard();
        hapticTick();
      } else {
        const result = await state.finish();
        if (result.status !== 'saved') {
          hapticWarning();
          return;
        }
        hapticSuccess();
        router.push({ pathname: '/workout/[id]', params: { id: result.workoutId, finished: '1' } });
      }
      clearEndedRestAlert();
    } catch {
      hapticWarning();
    } finally {
      ending.current = false;
      setBusy(false);
    }
  }
  const info =
    completed === 0
      ? 'No completed sets. Discarding removes this session.'
      : 'Save ' +
        completed +
        (completed === 1 ? ' completed set.' : ' completed sets.') +
        (pending
          ? ' ' +
            pending +
            ' unfinished ' +
            (pending === 1 ? 'set will' : 'sets will') +
            ' be omitted.'
          : '') +
        ' Discarding deletes the entire session.';
  return (
    <View
      testID="workout-mini"
      style={{
        backgroundColor: colors.surface,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
      }}
    >
      <View style={styles.content}>
        <View style={styles.row}>
          <IconButton
            label={expanded ? 'Collapse workout' : 'Expand workout'}
            icon={expanded ? ArrowDownIcon : ArrowUpIcon}
            onPress={() => {
              expand(!expanded);
              hapticTick();
            }}
          />
          <PressableScale
            accessibilityLabel={
              'Return to workout, ' +
              workout.name +
              ', ' +
              current +
              ', ' +
              completed +
              ' of ' +
              total +
              ' sets'
            }
            style={styles.name}
            onPress={open}
            disabled={busy}
          >
            <AppText variant="bodyStrong" numberOfLines={1}>
              {workout.name}
            </AppText>
            <AppText variant="caption" numberOfLines={1} tone="muted">
              {current}
            </AppText>
          </PressableScale>
          <SessionClock workout={workout} />
          <IconButton
            label="End workout"
            testID="mini-end"
            icon={XIcon}
            disabled={busy}
            onPress={() => setReview(true)}
          />
        </View>
        <View style={styles.progress}>
          <Meter
            fraction={total ? completed / total : 0}
            label={completed + ' of ' + total + ' sets complete'}
          />
        </View>
        <Animated.View
          aria-hidden={!expanded}
          pointerEvents={expanded ? 'auto' : 'none'}
          style={{
            maxHeight: expanded ? Math.ceil(76 * Math.max(1, fontScale)) : 0,
            opacity: expanded ? 1 : 0,
            overflow: 'hidden',
            transitionProperty: ['maxHeight', 'opacity'],
            transitionDuration: reduced ? 0 : 190,
            transitionTimingFunction: 'ease-out',
          }}
        >
          <View style={styles.detail}>
            <AppText variant="label" tabular style={{ flex: 1 }}>
              {total ? completed + '/' + total + ' sets' : 'No sets yet'}
            </AppText>
            <Button
              compact
              onPress={open}
              label="Return to workout"
              testID="mini-return"
              loading={busy}
              style={{ flexShrink: 1 }}
              icon={<PlayIcon size={16} color={colors.accent} weight="fill" />}
            />
          </View>
        </Animated.View>
        {error && (
          <Reveal kind="error">
            <AppText
              tone="danger"
              variant="caption"
              accessibilityRole="alert"
              style={styles.progress}
            >
              {error}
            </AppText>
          </Reveal>
        )}
      </View>
      <ActionSheet
        title={'End ' + workout.name + '?'}
        description={info}
        visible={review}
        onClose={() => setReview(false)}
        actions={[
          ...(completed
            ? [
                {
                  label: 'Finish and save',
                  icon: CheckIcon,
                  onPress: () => void end(false),
                  testID: 'mini-finish',
                },
              ]
            : []),
          { label: 'Keep training', onPress: () => setReview(false) },
          {
            label: 'Discard workout',
            icon: TrashIcon,
            destructive: true,
            onPress: () => void end(true),
            testID: 'mini-discard',
          },
        ]}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  name: { flex: 1, minHeight: 48, justifyContent: 'center' },
  time: { alignItems: 'flex-end', flexShrink: 1 },
  progress: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
});
