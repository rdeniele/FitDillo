import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import {
  ActionSheet,
  AppText,
  Button,
  ChipGroup,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  Screen,
  TextField,
} from '@/components/ui';
import { CopyIcon, DotsThreeIcon, PlusIcon, TrashIcon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { useEnvironments } from '@/features/environments/hooks';
import { ExercisePickerModal } from '@/features/exercises/components/ExercisePickerModal';
import { WorkoutMuscles } from '@/features/exercises/components/WorkoutMuscles';
import { useExercises } from '@/features/exercises/hooks';
import { DemoSplit } from '@/features/routines/components/DemoSplit';
import { useProfile } from '@/features/profile/profileStore';
import { RoutineExerciseEditor } from '@/features/routines/components/RoutineExerciseEditor';
import {
  isRoutineSavable,
  moveRoutineExercise,
  removeRoutineExercise,
  replaceRoutineExercise,
  setRoutineRepRange,
  setRoutineSetCount,
  updateRoutineExercise,
  updateRoutineSet,
} from '@/features/routines/draft';
import {
  useDeleteRoutine,
  useDuplicateRoutine,
  useRoutine,
  useSaveRoutine,
} from '@/features/routines/hooks';
import { newRoutineExercise } from '@/features/routines/routineRepo';
import type { Routine, RoutineSet } from '@/features/routines/types';
import { newId } from '@/lib/id';
import { useGoBack } from '@/lib/navigation';

export default function RoutineScreen() {
  const { id, addExercise } = useLocalSearchParams<{ id: string; addExercise?: string }>();
  const { query: library } = useExercises();
  const extra = library.data?.find((e) => e.id === addExercise && e.archivedAt === null);
  const goBack = useGoBack();
  const isNew = id === 'new';
  const existing = useRoutine(isNew ? undefined : id);

  if ((!isNew && existing.isPending) || (addExercise && library.isPending)) {
    return (
      <Screen title="Routine" onBack={goBack}>
        <LoadingState />
      </Screen>
    );
  }
  if (!isNew && !existing.data) {
    return (
      <Screen title="Routine" onBack={goBack}>
        <ErrorState message="This routine no longer exists." />
      </Screen>
    );
  }
  if (addExercise && !extra)
    return (
      <Screen title="Routine" onBack={goBack}>
        <ErrorState message="This exercise is unavailable. Choose another suggestion." />
      </Screen>
    );
  // Keyed so the draft starts from the loaded routine.
  return (
    <RoutineBuilder
      extra={extra}
      key={existing.data?.id ?? 'new'}
      existing={existing.data ?? null}
    />
  );
}

function RoutineBuilder({
  existing,
  extra,
}: {
  existing: Routine | null;
  extra?: Parameters<typeof newRoutineExercise>[0];
}) {
  const router = useRouter();
  const goBack = useGoBack();
  const { colors } = useTheme();
  const { weightUnit, activeEnvironmentId } = useProfile();
  const { query: library } = useExercises();
  const environments = useEnvironments();
  const save = useSaveRoutine();
  const remove = useDeleteRoutine();
  const duplicate = useDuplicateRoutine();

  const [routine, setRoutine] = useState<Routine>(() => {
    const draft: Routine = existing ?? {
      id: newId(),
      name: '',
      notes: '',
      environmentId: null,
      exercises: [],
    };
    return extra && !draft.exercises.some((e) => e.exerciseId === extra.id)
      ? { ...draft, exercises: [...draft.exercises, newRoutineExercise(extra)] }
      : draft;
  });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Stable callbacks keep each exercise editor from re-rendering when another changes.
  const onSetCount = useCallback(
    (exerciseId: string, count: number) =>
      setRoutine((draft) => setRoutineSetCount(draft, exerciseId, count)),
    [],
  );
  const onRepRange = useCallback(
    (exerciseId: string, min: number | null, max: number | null) =>
      setRoutine((draft) => setRoutineRepRange(draft, exerciseId, min, max)),
    [],
  );
  const onRest = useCallback(
    (exerciseId: string, restSeconds: number | null) =>
      setRoutine((draft) => updateRoutineExercise(draft, exerciseId, { restSeconds })),
    [],
  );
  const onSetChange = useCallback(
    (exerciseId: string, setId: string, patch: Partial<RoutineSet>) =>
      setRoutine((draft) => updateRoutineSet(draft, exerciseId, setId, patch)),
    [],
  );
  const onMove = useCallback(
    (exerciseId: string, offset: -1 | 1) =>
      setRoutine((draft) => moveRoutineExercise(draft, exerciseId, offset)),
    [],
  );
  const onRemove = useCallback(
    (exerciseId: string) => setRoutine((draft) => removeRoutineExercise(draft, exerciseId)),
    [],
  );

  // Saving invalidates every routine query, including this routine's own.
  const submit = () => save.mutate(routine, { onSuccess: goBack });

  const place = environments.data?.find(
    (item) => item.id === (routine.environmentId ?? activeEnvironmentId),
  );
  const environmentOptions = (environments.data ?? []).map((environment) => ({
    value: environment.id,
    label: environment.name,
  }));

  return (
    <Screen
      title={existing ? 'Edit routine' : 'New routine'}
      onBack={goBack}
      testID="routine-screen"
      headerRight={
        existing ? (
          <IconButton
            icon={DotsThreeIcon}
            weight="bold"
            label="More routine actions"
            onPress={() => setMenuOpen(true)}
            testID="routine-menu"
          />
        ) : undefined
      }
      footer={
        <>
          {(save.isError || remove.isError || duplicate.isError) && (
            <ErrorState message="That could not be saved. Try again." />
          )}
          <Button
            variant="primary"
            label="Save routine"
            disabled={!isRoutineSavable(routine)}
            loading={save.isPending}
            onPress={submit}
            testID="routine-save"
          />
        </>
      }
    >
      <TextField
        label="Routine name"
        value={routine.name}
        onChangeText={(name) => setRoutine((draft) => ({ ...draft, name }))}
        placeholder="Push day, Upper body, Full body A"
        maxLength={50}
        autoCapitalize="sentences"
        testID="routine-name"
      />
      {__DEV__ && !existing && !routine.name && !routine.notes && !routine.exercises.length && (
        <DemoSplit onSelect={(draft) => setRoutine({ ...routine, ...draft })} />
      )}

      {routine.exercises.length === 0 ? (
        <EmptyState
          title="No exercises yet"
          message="Add the exercises you do in this session, in order."
        />
      ) : (
        routine.exercises.map((exercise, position) => (
          <RoutineExerciseEditor
            key={exercise.id}
            exercise={exercise}
            weightUnit={weightUnit}
            isFirst={position === 0}
            isLast={position === routine.exercises.length - 1}
            onSetCount={onSetCount}
            onRepRange={onRepRange}
            onRest={onRest}
            onSetChange={onSetChange}
            onMove={onMove}
            onRemove={onRemove}
            onReplace={setReplacing}
            loads={
              place?.weightsKg &&
              library.data
                ?.find((item) => item.id === exercise.exerciseId)
                ?.equipmentIds.flatMap((id) => place.weightsKg?.[id] ?? [])
            }
            placeName={place?.name}
          />
        ))
      )}

      <WorkoutMuscles items={routine.exercises} />
      <Button
        label="Add exercise"
        icon={<PlusIcon size={20} color={colors.accent} />}
        onPress={() => setPickerOpen(true)}
        testID="routine-add-exercise"
      />

      {environmentOptions.length > 0 && (
        <>
          <AppText variant="bodyStrong">Usually done at (optional)</AppText>
          <ChipGroup
            label="Usually done at"
            options={environmentOptions}
            selected={routine.environmentId ? [routine.environmentId] : []}
            onToggle={(environmentId) =>
              setRoutine((draft) => ({
                ...draft,
                environmentId: draft.environmentId === environmentId ? null : environmentId,
              }))
            }
          />
        </>
      )}

      <TextField
        label="Notes (optional)"
        value={routine.notes}
        onChangeText={(notes) => setRoutine((draft) => ({ ...draft, notes }))}
        multiline
        maxLength={500}
      />

      <ExercisePickerModal
        visible={pickerOpen || replacing !== null}
        title={replacing ? 'Replace exercise' : 'Add exercise'}
        onClose={() => {
          setPickerOpen(false);
          setReplacing(null);
        }}
        onPick={(exercise) =>
          setRoutine((draft) =>
            replacing
              ? replaceRoutineExercise(draft, replacing, exercise)
              : {
                  ...draft,
                  exercises: [...draft.exercises, newRoutineExercise(exercise)],
                },
          )
        }
      />

      <ActionSheet
        visible={menuOpen}
        title={existing?.name ?? 'Routine'}
        onClose={() => setMenuOpen(false)}
        actions={[
          {
            label: 'Duplicate routine',
            icon: CopyIcon,
            onPress: () =>
              existing &&
              duplicate.mutate(existing.id, {
                onSuccess: (copyId) => (copyId ? router.replace(`/routines/${copyId}`) : goBack()),
              }),
            testID: 'routine-duplicate',
          },
          {
            label: 'Delete routine',
            icon: TrashIcon,
            destructive: true,
            onPress: () => setConfirmDelete(true),
            testID: 'routine-delete',
          },
        ]}
      />

      <ConfirmDialog
        visible={confirmDelete}
        title={`Delete ${existing?.name ?? 'this routine'}?`}
        message="Workouts you already logged are kept."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (existing) remove.mutate(existing.id, { onSuccess: goBack });
        }}
      />
    </Screen>
  );
}
