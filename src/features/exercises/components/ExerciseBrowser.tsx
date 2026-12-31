import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button, Chip, EmptyState, ErrorState, ListRow, LoadingState } from '@/components/ui';
import { MagnifyingGlassIcon, PlusIcon } from '@/components/ui/icons';
import { useStyles, useTheme } from '@/design/theme';
import { radius, spacing, touchTarget, typeScale, type Theme } from '@/design/tokens';
import { useActiveEnvironment } from '@/features/environments/hooks';

import { MUSCLE_GROUPS, describeEquipment, describeMuscles, type MuscleGroupId } from '../catalog';
import { useExercises } from '../hooks';
import { filterExercises, searchExercises, type ExerciseFilters } from '../search';
import type { Exercise } from '../types';
import { ExerciseIcon, GuideButton } from './ExerciseGuide';

type Scope = 'all' | 'recent' | 'favorites' | 'equipment' | 'bodyweight' | 'custom';

const SCOPE_FILTERS: Record<Scope, (equipment: ReadonlySet<string>) => ExerciseFilters> = {
  all: () => ({}),
  recent: () => ({ recentOnly: true }),
  favorites: () => ({ favoritesOnly: true }),
  equipment: (equipment) => ({ availableEquipment: equipment }),
  bodyweight: () => ({ bodyweightOnly: true }),
  custom: () => ({ customOnly: true }),
};

export function describeExercise(exercise: Exercise): string {
  return [
    exercise.isCustom ? 'Custom' : null,
    describeMuscles(exercise.primaryMuscles) || null,
    describeEquipment(exercise.equipmentIds),
  ]
    .filter(Boolean)
    .join(' · ');
}

export interface ExerciseBrowserProps {
  onSelect: (exercise: Exercise) => void;
  /** Called with the current search text when the person asks to create an exercise. */
  onCreate?: (suggestedName: string) => void;
  /** "pick" shows a plus on each row; "browse" shows the usual caret. */
  mode?: 'browse' | 'pick';
}

/**
 * Search, filters and the result list. Shared by the library screen and by the picker
 * that adds exercises to routines and workouts, so both behave identically.
 */
export function ExerciseBrowser({ onSelect, onCreate, mode = 'browse' }: ExerciseBrowserProps) {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const { query, index } = useExercises();
  const environment = useActiveEnvironment();

  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<Scope>('all');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroupId | null>(null);

  const equipment = useMemo(() => new Set(environment?.equipmentIds ?? []), [environment]);
  const results = useMemo(
    () =>
      filterExercises(searchExercises(index, search), {
        ...SCOPE_FILTERS[scope](equipment),
        muscleGroup: muscleGroup ?? undefined,
      }),
    [index, search, scope, equipment, muscleGroup],
  );

  const scopes: { id: Scope; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'recent', label: 'Recent' },
    { id: 'favorites', label: 'Favorites' },
    // Only offered once an environment is chosen; otherwise it would filter by nothing.
    ...(environment ? [{ id: 'equipment' as const, label: environment.name }] : []),
    { id: 'bodyweight', label: 'Bodyweight' },
    { id: 'custom', label: 'Custom' },
  ];

  let body: ReactNode;
  if (query.isPending) {
    body = <LoadingState label="Loading exercises" />;
  } else if (query.isError) {
    body = <ErrorState onRetry={() => void query.refetch()} />;
  } else {
    body = (
      <FlatList
        data={results}
        keyExtractor={(exercise) => exercise.id}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={12}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {mode === 'pick' ? (
              <GuideButton id={item.id} iconId={item.iconId} name={item.name} />
            ) : null}
            <View style={{ flex: 1 }}>
              <ListRow
                title={item.name}
                leading={
                  mode === 'browse' ? <ExerciseIcon id={item.iconId ?? item.id} /> : undefined
                }
                subtitle={describeExercise(item)}
                onPress={() => onSelect(item)}
                trailing={
                  mode === 'pick' ? <PlusIcon size={20} color={colors.accent} /> : undefined
                }
                testID={`exercise-${item.id}`}
              />
            </View>
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            title="No exercises match"
            message="Try another name, or clear a filter."
            action={
              onCreate && (
                <Button
                  label={search.trim() ? `Create "${search.trim()}"` : 'Create an exercise'}
                  onPress={() => onCreate(search.trim())}
                  compact
                />
              )
            }
          />
        }
      />
    );
  }

  return (
    <View style={styles.fill}>
      <View style={styles.controls}>
        <View style={styles.search}>
          <MagnifyingGlassIcon size={20} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Search exercises"
            placeholder="Name, muscle or equipment"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.accent}
            value={search}
            onChangeText={setSearch}
            autoCorrect={false}
            returnKeyType="search"
            style={styles.searchInput}
            testID="exercise-search"
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}
        >
          {scopes.map((item) => (
            <Chip
              key={item.id}
              label={item.label}
              selected={scope === item.id}
              onPress={() => setScope(item.id)}
            />
          ))}
          <View style={styles.chipDivider} />
          {MUSCLE_GROUPS.map((group) => (
            <Chip
              key={group.id}
              label={group.label}
              selected={muscleGroup === group.id}
              onPress={() => setMuscleGroup(muscleGroup === group.id ? null : group.id)}
            />
          ))}
        </ScrollView>
      </View>
      {body}
    </View>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    fill: { flex: 1 },
    controls: { gap: spacing.md, paddingBottom: spacing.sm },
    search: {
      minHeight: touchTarget,
      marginHorizontal: spacing.xl,
      paddingHorizontal: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surface,
    },
    searchInput: {
      flex: 1,
      minHeight: touchTarget - 2,
      color: colors.text,
      fontFamily: typeScale.body.fontFamily,
      fontSize: typeScale.body.fontSize,
    },
    chips: { paddingHorizontal: spacing.xl, gap: spacing.sm, alignItems: 'center' },
    chipDivider: { width: 1, height: 24, backgroundColor: colors.border },
    list: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  });
