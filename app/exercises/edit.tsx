import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { ExerciseIcon } from '@/features/exercises/components/ExerciseGuide';
import { MuscleMap } from '@/features/exercises/components/MuscleMap';
import { STARTER_EXERCISES } from '@/features/exercises/seed/starterExercises';

import {
  ActionSheet,
  AppText,
  Button,
  ChipGroup,
  ErrorState,
  ListRow,
  LoadingState,
  PressableScale,
  Screen,
  TextField,
} from '@/components/ui';
import { EQUIPMENT, MUSCLE_LABELS, TRACKING_LABELS } from '@/features/exercises/catalog';
import { exerciseDraft } from '@/features/exercises/draft';
import { useExercise, useSaveCustomExercise } from '@/features/exercises/hooks';
import {
  MUSCLES,
  TRACKING_TYPES,
  customExerciseSchema,
  type CustomExerciseInput,
} from '@/features/exercises/types';
import { useGoBack } from '@/lib/navigation';

const MUSCLE_OPTIONS = MUSCLES.map((muscle) => ({ value: muscle, label: MUSCLE_LABELS[muscle] }));
const EQUIPMENT_OPTIONS = EQUIPMENT.map((item) => ({ value: item.id as string, label: item.name }));

const toggled = <T,>(list: readonly T[], item: T): T[] =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

export default function EditExerciseScreen() {
  const { id, name, copyFrom } = useLocalSearchParams<{
    id?: string;
    name?: string;
    copyFrom?: string;
  }>();
  const goBack = useGoBack();
  const sourceId = copyFrom ?? id;
  const existing = useExercise(sourceId ?? '');
  const title = copyFrom ? 'Duplicate exercise' : id ? 'Edit exercise' : 'New exercise';

  if (sourceId && existing.isPending) {
    return (
      <Screen title={title} onBack={goBack}>
        <LoadingState />
      </Screen>
    );
  }
  if (sourceId && (!existing.data?.isCustom || existing.data.archivedAt !== null)) {
    return (
      <Screen title={title} onBack={goBack}>
        <ErrorState
          message="This custom exercise is unavailable."
          onRetry={existing.isError ? () => void existing.refetch() : undefined}
        />
      </Screen>
    );
  }
  const draft = sourceId && existing.data ? exerciseDraft(existing.data, Boolean(copyFrom)) : null;
  return (
    <ExerciseForm
      key={title + sourceId}
      title={title}
      duplicate={Boolean(copyFrom)}
      editId={draft?.id}
      initial={
        draft?.values ?? {
          name: name ?? '',
          trackingType: 'weight_reps',
          primaryMuscles: [],
          equipmentIds: [],
          instructions: '',
        }
      }
    />
  );
}

function ExerciseForm({
  title,
  duplicate,
  editId,
  initial,
}: {
  title: string;
  duplicate: boolean;
  editId?: string;
  initial: CustomExerciseInput;
}) {
  const goBack = useGoBack();
  const router = useRouter();
  const save = useSaveCustomExercise();
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [choosingIcon, chooseIcon] = useState(false);
  const [showSupport, toggleSupport] = useState(Boolean(initial.secondaryMuscles?.length));
  const { control, handleSubmit, setValue } = useForm<CustomExerciseInput>({
    resolver: zodResolver(customExerciseSchema),
    defaultValues: initial,
  });
  const [main, extra = [], iconId] = useWatch({
    control,
    name: ['primaryMuscles', 'secondaryMuscles', 'iconId'],
  });

  // Saving invalidates every exercise query, so the library and detail views refresh.
  const submit = handleSubmit((input) =>
    save.mutate(
      { input, id: editId },
      {
        onSuccess: (savedId) => {
          if (duplicate) router.replace({ pathname: '/exercises/[id]', params: { id: savedId } });
          else goBack();
        },
      },
    ),
  );

  return (
    <Screen
      title={title}
      onBack={goBack}
      testID="exercise-edit-screen"
      footer={
        <>
          {save.isError && <ErrorState message="The exercise could not be saved. Try again." />}
          <Button
            variant="primary"
            label={duplicate ? 'Save copy' : 'Save exercise'}
            loading={save.isPending}
            onPress={() => void submit()}
            testID="exercise-save"
          />
        </>
      }
    >
      {duplicate && (
        <AppText variant="label" tone="muted">
          This copy will start with an empty workout history.
        </AppText>
      )}
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <PressableScale
          accessibilityLabel="Choose exercise icon"
          onPress={() => chooseIcon(!choosingIcon)}
        >
          <ExerciseIcon id={iconId} size={58} />
        </PressableScale>
        <View style={{ flex: 1 }}>
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState }) => (
              <TextField
                label="Name"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                autoCapitalize="sentences"
                maxLength={60}
                testID="exercise-name"
              />
            )}
          />
        </View>
      </View>
      <Button
        label={choosingIcon ? 'Close icon picker' : 'Choose icon'}
        compact
        variant="ghost"
        onPress={() => chooseIcon(!choosingIcon)}
      />
      {choosingIcon && (
        <>
          <AppText variant="caption" tone="muted">
            Choose a picture for the list. Your video and muscle selections stay separate.
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[{ id: '', name: 'Default barbell' }, ...STARTER_EXERCISES].map((item) => (
              <PressableScale
                key={item.id}
                accessibilityLabel={'Use ' + item.name + ' icon'}
                accessibilityState={{ selected: item.id === (iconId ?? '') }}
                onPress={() => {
                  setValue('iconId', item.id || undefined, { shouldDirty: true });
                  chooseIcon(false);
                }}
              >
                <ExerciseIcon id={item.id} size={50} />
              </PressableScale>
            ))}
          </View>
        </>
      )}

      <Controller
        control={control}
        name="trackingType"
        render={({ field }) => (
          <>
            <ListRow
              title="What you record"
              subtitle={TRACKING_LABELS[field.value]}
              onPress={() => setTrackingOpen(true)}
              testID="exercise-tracking"
            />
            {editId && (
              <AppText variant="caption" tone="muted">
                Changing this affects future workouts only. Past sets keep what was recorded.
              </AppText>
            )}
            <ActionSheet
              visible={trackingOpen}
              title="What you record for each set"
              onClose={() => setTrackingOpen(false)}
              actions={TRACKING_TYPES.map((type) => ({
                label: TRACKING_LABELS[type],
                selected: field.value === type,
                onPress: () => field.onChange(type),
              }))}
            />
          </>
        )}
      />

      <Controller
        control={control}
        name="primaryMuscles"
        render={({ field, fieldState }) => (
          <>
            <AppText variant="bodyStrong">Main muscles</AppText>
            <ChipGroup
              label="Main muscles"
              options={MUSCLE_OPTIONS}
              selected={field.value}
              onToggle={(muscle) => {
                if (extra.includes(muscle))
                  setValue(
                    'secondaryMuscles',
                    extra.filter((id) => id !== muscle),
                  );
                field.onChange(toggled(field.value, muscle));
              }}
            />
            {fieldState.error?.message && (
              <AppText variant="caption" tone="danger">
                {fieldState.error.message}
              </AppText>
            )}
          </>
        )}
      />

      <Controller
        control={control}
        name="secondaryMuscles"
        render={({ field, fieldState }) => (
          <>
            <Button
              label={showSupport ? 'Hide supporting muscles' : 'Supporting muscles (optional)'}
              variant="ghost"
              compact
              onPress={() => toggleSupport(!showSupport)}
            />
            {showSupport && (
              <ChipGroup
                label="Supporting muscles"
                options={MUSCLE_OPTIONS.filter((o) => !main.includes(o.value))}
                selected={field.value ?? []}
                onToggle={(id) => field.onChange(toggled(field.value ?? [], id))}
              />
            )}
            {fieldState.error?.message && (
              <AppText tone="danger">{fieldState.error.message}</AppText>
            )}
          </>
        )}
      />
      <MuscleMap primary={main} secondary={extra} />
      <Controller
        control={control}
        name="equipmentIds"
        render={({ field }) => (
          <>
            <AppText variant="bodyStrong">Equipment needed</AppText>
            <AppText variant="label" tone="muted">
              Leave empty for a bodyweight exercise.
            </AppText>
            <ChipGroup
              label="Equipment needed"
              options={EQUIPMENT_OPTIONS}
              selected={field.value}
              onToggle={(equipmentId) => field.onChange(toggled(field.value, equipmentId))}
            />
          </>
        )}
      />

      <Controller
        control={control}
        name="videoUrl"
        render={({ field, fieldState }) => (
          <TextField
            label="Video guide link (optional)"
            placeholder="https://"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            helper="Opens in your browser or video app when tapped."
            testID="exercise-video-link"
          />
        )}
      />
      <Controller
        control={control}
        name="instructions"
        render={({ field, fieldState }) => (
          <TextField
            label="Notes or instructions (optional)"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            multiline
            maxLength={2000}
            testID="exercise-instructions"
          />
        )}
      />
    </Screen>
  );
}
