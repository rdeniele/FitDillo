import { useState } from 'react';
import { AppText, ErrorState, LoadingState } from '@/components/ui';
import { useEnvironments } from '@/features/environments/hooks';
import { useExercise } from '@/features/exercises/hooks';
import { useActiveWorkoutStore } from '../activeWorkoutStore';
import type { DisplayUnits } from '../format';
import { useExerciseSessions, useNow } from '../hooks';
import type { WorkoutExercise } from '../types';
import { TargetPanel } from './TargetPanel';

type Props = { exercise: WorkoutExercise; units: DisplayUnits; onFilled: () => void };

/** Mounted only when the lifter requests a target. Logging never waits for these reads. */
export function WorkoutTarget({ exercise, units, onFilled }: Props) {
  const history = useExerciseSessions(exercise.exerciseId);
  const library = useExercise(exercise.exerciseId);
  const places = useEnvironments();
  const gymId = useActiveWorkoutStore((state) => state.workout?.environmentId);
  const repeated = useActiveWorkoutStore(
    (state) =>
      (state.workout?.exercises.filter((e) => e.exerciseId === exercise.exerciseId).length ?? 0) >
      1,
  );
  const [stale, setStale] = useState(false);
  const now = useNow(true, 60000);
  const failed = [history, library, places].filter((q) => q.isError);
  if (failed.length)
    return (
      <ErrorState
        message="Could not load target details. You can still log manually."
        onRetry={() => failed.forEach((q) => void q.refetch())}
      />
    );
  if (!history.isSuccess || !library.isSuccess || !places.isSuccess)
    return <LoadingState label="Checking recent sets" />;
  if (!library.data || library.data.trackingType !== exercise.trackingType)
    return <AppText tone="muted">The exercise has changed. Log this set manually.</AppText>;
  const environment = places.data.find((place) => place.id === gymId) ?? null;
  if (gymId && !environment)
    return (
      <AppText tone="muted">
        This workout’s gym is no longer available. Log this set manually.
      </AppText>
    );
  const sessions = history.data.sessions.slice(0, 2);
  if (repeated || sessions[0]?.repeatedBlocks)
    return (
      <AppText tone="muted">
        This exercise appears more than once in this workout or the last session. Choose your target
        manually.
      </AppText>
    );
  return (
    <>
      {stale && (
        <AppText tone="muted" accessibilityLiveRegion="polite">
          The set changed. Nothing was filled.
        </AppText>
      )}
      <TargetPanel
        exercise={exercise}
        sessions={sessions[1]?.repeatedBlocks ? sessions.slice(0, 1) : sessions}
        units={units}
        now={now}
        equipmentIds={library.data.equipmentIds}
        environment={environment}
        onFill={(id, target) => {
          if (useActiveWorkoutStore.getState().fillTarget(exercise, id, target)) onFilled();
          else setStale(true);
        }}
      />
    </>
  );
}
