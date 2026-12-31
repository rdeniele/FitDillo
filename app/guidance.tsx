import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Screen, AppText, Button, TextField, Chip } from '@/components/ui';
import { useGoBack } from '@/lib/navigation';
import { useActiveWorkoutStore } from '@/features/workout/activeWorkoutStore';
import { supportsPose, sampleClip } from '@/features/guidance/pose';
import type { Movement } from '@/features/guidance/count';
import { TRACKING_FIELDS } from '@/features/exercises/catalog';

export default function Guidance() {
  const back = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = useActiveWorkoutStore((s) => s.workout?.exercises.find((e) => e.id === id));
  const [report, setReport] = useState<Awaited<ReturnType<typeof sampleClip>>>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [move, setMove] = useState<Movement>();
  const [reps, setReps] = useState('');
  const target = exercise?.sets.find((s) => s.completedAt === null && s.reps === null);
  async function choose() {
    setBusy(true);
    setFailed(false);
    setReport(undefined);
    setReps('');
    setMove(undefined);
    try {
      const result = await sampleClip();
      setReport(result);
      setMove(result?.suggested?.move);
      if (result?.suggested) setReps(String(result.suggested.reps));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen title="Rep estimate" onBack={back}>
      {!supportsPose ||
      !exercise ||
      !target ||
      !TRACKING_FIELDS[exercise.trackingType].includes('reps') ? (
        <AppText>Use manual logging for this set.</AppText>
      ) : (
        <>
          <AppText variant="heading">{exercise.exerciseName}</AppText>
          <AppText>
            Experimental · Choose a 1–45 second side-view video of one person doing squats, curls or
            push-ups. Keep the full body in view. For curls, show one arm throughout.
          </AppText>
          <AppText tone="muted">
            MediaPipe processes frames on this device. No video is added to your log. A temporary
            copy may remain in the device cache.
          </AppText>
          <Button
            disabled={busy}
            label={busy ? 'Analyzing clip…' : 'Choose video'}
            onPress={() => void choose()}
          />
          {failed && (
            <AppText accessibilityRole="alert">
              Could not read the clip. Try a shorter local video or enter reps manually.
            </AppText>
          )}
          {report && (
            <>
              <AppText>
                {report.suggested
                  ? 'Possible movement · ' + report.suggested.move
                  : 'Movement uncertain. Select the movement yourself.'}
              </AppText>
              {report.counts.map((row) => (
                <Chip
                  key={row.move}
                  label={row.move + ' · ' + row.reps + ' estimated'}
                  selected={move === row.move}
                  onPress={() => {
                    setMove(row.move);
                    setReps(String(row.reps));
                  }}
                />
              ))}
              {move && (
                <>
                  <AppText tone="muted">
                    Counts can miss partial reps or include unrelated movement. Check the estimate
                    before applying it to the first empty set.
                  </AppText>
                  <TextField
                    label="Reviewed reps"
                    keyboardType="number-pad"
                    value={reps}
                    onChangeText={setReps}
                  />
                  <Button
                    label="Use reps in empty set"
                    disabled={!/^[1-9]\d{0,2}$/.test(reps)}
                    onPress={() => {
                      useActiveWorkoutStore
                        .getState()
                        .updateSet(exercise.id, target.id, { reps: Number(reps) });
                      back();
                    }}
                  />
                </>
              )}
            </>
          )}
        </>
      )}
    </Screen>
  );
}
