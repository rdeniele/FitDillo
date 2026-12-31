import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import {
  AppText,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  ListRow,
  PressableScale,
  QueryState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { useTheme } from '@/design/theme';
import { touchTarget, spacing } from '@/design/tokens';
import { MuscleMap } from '@/features/exercises/components/MuscleMap';
import { SET_TYPE_LABELS } from '@/features/routines/types';
import { StarIcon } from '@/components/ui/icons';
import {
  DIFFICULTY_LABELS,
  DISCIPLINE_LABELS,
  TRACKING_LABELS,
  describeEquipment,
} from '@/features/exercises/catalog';
import { useArchiveExercise, useExercise, useToggleFavorite } from '@/features/exercises/hooks';
import type { Exercise } from '@/features/exercises/types';
import { ExerciseIcon, ExerciseGuide } from '@/features/exercises/components/ExerciseGuide';
import { useProfile } from '@/features/profile/profileStore';
import { ProgressChart } from '@/features/workout/components/ProgressChart';
import { numberedSets } from '@/features/workout/engine';
import { formatSet } from '@/features/workout/format';
import { useExerciseSessions } from '@/features/workout/hooks';
import { RECORD_KINDS, RECORD_LABELS, formatRecordValue } from '@/features/workout/records';
import { useGoBack } from '@/lib/navigation';
import { formatDay } from '@/lib/time';

function Detail({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <View>
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      <AppText>{value}</AppText>
    </View>
  );
}

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack();
  const exercise = useExercise(id);
  const favorite = useToggleFavorite();
  const data = exercise.data;

  return (
    <Screen
      title="Exercise"
      onBack={goBack}
      testID="exercise-screen"
      headerRight={
        data ? (
          <IconButton
            icon={StarIcon}
            weight={data.isFavorite ? 'fill' : 'regular'}
            tone={data.isFavorite ? 'accent' : 'muted'}
            selected={data.isFavorite}
            label={data.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            onPress={() => favorite.mutate({ id: data.id, favorite: !data.isFavorite })}
            testID="exercise-favorite"
          />
        ) : undefined
      }
    >
      <QueryState
        query={exercise}
        isEmpty={(value) => value === null}
        empty={<ErrorState message="This exercise could not be found." />}
      >
        {(value) => (value ? <ExerciseDetails key={value.id} exercise={value} /> : null)}
      </QueryState>
    </Screen>
  );
}

function ExerciseDetails({ exercise }: { exercise: Exercise }) {
  const router = useRouter();
  const goBack = useGoBack();
  const profile = useProfile();
  const sessions = useExerciseSessions(exercise.id);
  const { colors } = useTheme();
  const tabs = [
    ['summary', 'Summary'],
    ['history', 'History'],
    ['guide', 'How to'],
  ] as const;
  const [tab, setTab] = useState<(typeof tabs)[number][0]>('summary');
  const archive = useArchiveExercise();
  const [confirmArchive, setConfirmArchive] = useState(false);
  const units = useMemo(
    () => ({ weight: profile.weightUnit, distance: profile.distanceUnit }),
    [profile.weightUnit, profile.distanceUnit],
  );

  const summary = [
    DISCIPLINE_LABELS[exercise.discipline] ?? exercise.discipline,
    exercise.difficulty ? DIFFICULTY_LABELS[exercise.difficulty] : null,
    TRACKING_LABELS[exercise.trackingType],
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <ExerciseIcon id={exercise.iconId ?? exercise.id} size={60} />
        <AppText variant="title" accessibilityRole="header" style={{ flex: 1 }}>
          {exercise.name}
        </AppText>
      </View>
      <AppText variant="label" tone="muted">
        {summary}
      </AppText>
      {exercise.archivedAt !== null && (
        <AppText variant="label" tone="muted">
          Archived. It stays in your history but is hidden from the library.
        </AppText>
      )}

      <View
        accessibilityRole="tablist"
        style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.border }}
      >
        {tabs.map(([key, label]) => (
          <PressableScale
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: tab === key }}
            testID={'detail-' + key}
            onPress={() => setTab(key)}
            style={{
              flex: 1,
              minHeight: touchTarget,
              justifyContent: 'center',
              alignItems: 'center',
              borderBottomWidth: 3,
              borderColor: tab === key ? colors.accent : 'transparent',
            }}
          >
            <AppText variant="labelStrong" tone={tab === key ? 'accent' : 'muted'}>
              {label}
            </AppText>
          </PressableScale>
        ))}
      </View>
      {tab === 'summary' && (
        <>
          <MuscleMap primary={exercise.primaryMuscles} secondary={exercise.secondaryMuscles} />
          <Detail label="Also called" value={exercise.aliases.join(', ')} />
          <Detail label="Equipment" value={describeEquipment(exercise.equipmentIds)} />

          <QueryState query={sessions}>
            {({ sessions: list, bests }) => (
              <View>
                <ProgressChart sessions={list} tracking={exercise.trackingType} units={units} />
                {RECORD_KINDS.filter((kind) => bests[kind] !== undefined).map((kind) => (
                  <ListRow
                    key={kind}
                    title={formatRecordValue(kind, bests[kind] ?? 0, units)}
                    subtitle={`${RECORD_LABELS[kind]}${kind === 'est_1rm' ? ' (an estimate)' : ''}`}
                  />
                ))}
              </View>
            )}
          </QueryState>
          {exercise.isCustom && exercise.archivedAt === null && (
            <>
              <Button
                label="Edit exercise"
                onPress={() =>
                  router.push({ pathname: '/exercises/edit', params: { id: exercise.id } })
                }
                testID="exercise-edit"
              />
              <Button
                label="Duplicate exercise"
                onPress={() =>
                  router.push({ pathname: '/exercises/edit', params: { copyFrom: exercise.id } })
                }
                testID="exercise-duplicate"
              />
              <Button
                variant="danger"
                label="Archive exercise"
                onPress={() => setConfirmArchive(true)}
                testID="exercise-archive"
              />
            </>
          )}
          {archive.isError && (
            <ErrorState message="The exercise could not be archived. Try again." />
          )}
        </>
      )}
      {tab === 'guide' && (
        <>
          <SectionHeader title="How to do it" />
          <ExerciseGuide exercise={exercise} />
          <Detail label="Common mistakes" value={exercise.commonMistakes} />
          <Detail label="Safety" value={exercise.safetyNotes} />
          <AppText variant="caption" tone="muted">
            {exercise.isCustom
              ? 'Your own exercise. Only you can see it.'
              : `${exercise.source === 'NourishBase starter set' ? 'FitDillo starter set' : exercise.source}. ${
                  exercise.isReviewed
                    ? 'Reviewed by a qualified professional.'
                    : 'General guidance that has not been reviewed by a qualified professional. Stop if something hurts.'
                }`}
          </AppText>
        </>
      )}
      {tab === 'history' && (
        <>
          <SectionHeader title="Recent sessions" />
          <QueryState
            query={sessions}
            isEmpty={(value) => value.sessions.length === 0}
            empty={
              <EmptyState
                title="Not logged yet"
                message="Sets you complete for this exercise will show here."
              />
            }
          >
            {({ sessions: list }) => (
              <View style={{ gap: spacing.lg }}>
                {list.map((session) => (
                  <View key={session.workoutId}>
                    <ListRow
                      title={session.workoutName}
                      subtitle={formatDay(session.endedAt, true)}
                      onPress={() => router.push(`/workout/${session.workoutId}`)}
                    />
                    {numberedSets(session.sets).map(({ set, workingNumber }, index) => (
                      <View
                        key={set.id}
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          padding: spacing.md,
                          backgroundColor: index % 2 ? colors.surfaceMuted : 'transparent',
                        }}
                      >
                        <AppText
                          variant="labelStrong"
                          tone={set.setType === 'normal' ? 'muted' : 'accent'}
                          style={{ width: 100 }}
                        >
                          {set.setType === 'normal'
                            ? 'Set ' + workingNumber
                            : SET_TYPE_LABELS[set.setType]}
                        </AppText>
                        <AppText tabular>{formatSet(session.trackingType, set, units)}</AppText>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            )}
          </QueryState>
        </>
      )}
      <ConfirmDialog
        visible={confirmArchive}
        title={`Archive ${exercise.name}?`}
        message="It will be hidden from the library. Workouts and records that used it are kept."
        confirmLabel="Archive"
        destructive
        onCancel={() => setConfirmArchive(false)}
        onConfirm={() => {
          setConfirmArchive(false);
          archive.mutate(exercise.id, { onSuccess: goBack });
        }}
      />
    </>
  );
}
