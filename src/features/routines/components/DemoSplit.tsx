import { AppText, ChipGroup } from '@/components/ui';
import { STARTER_EXERCISES } from '@/features/exercises/seed/starterExercises';

import { newRoutineExercise } from '../routineRepo';
import type { Routine } from '../types';

const split = [
  { label: 'Push', ids: ['dumbbell_bench_press', 'dumbbell_shoulder_press', 'lateral_raise'] },
  { label: 'Pull', ids: ['pull_up', 'ring_row', 'dumbbell_row', 'rear_delt_fly'] },
  { label: 'Legs', ids: ['goblet_squat', 'dumbbell_romanian_deadlift', 'reverse_lunge'] },
];

type Draft = Pick<Routine, 'name' | 'notes' | 'exercises'>;

/** Drafts only. Nothing is written until the user explicitly saves the routine. */
export function DemoSplit({ onSelect }: { onSelect: (draft: Draft) => void }) {
  return (
    <>
      <AppText variant="caption" tone="muted">
        Demo routines · Home gym
      </AppText>
      <ChipGroup
        label="Demo routines"
        options={split.map(({ label }) => ({ label, value: label }))}
        selected={[]}
        onToggle={(name) => {
          const plan = split.find((part) => part.label === name);
          if (!plan) return;
          onSelect({
            name: 'Demo · ' + name,
            notes:
              'Home gym PPL. V-taper preference with shoulder and back emphasis and balanced development.',
            exercises: plan.ids.flatMap((id) => {
              const item = STARTER_EXERCISES.find((entry) => entry.id === id);
              return item ? [newRoutineExercise({ ...item, trackingType: item.tracking })] : [];
            }),
          });
        }}
      />
    </>
  );
}
