import { View } from 'react-native';
import { useInsights } from '@/features/insights/hooks';
import { useRouter } from 'expo-router';
import { Preferences } from './Preferences';
import { useState } from 'react';
import {
  ActionSheet,
  Button,
  QueryState,
  AppText,
  ChipGroup,
  ListRow,
  SectionHeader,
} from '@/components/ui';
import { useActiveEnvironment } from '@/features/environments/hooks';
import { ExerciseIcon } from '@/features/exercises/components/ExerciseGuide';
import { MUSCLES } from '@/features/exercises/types';
import { suggest, type readInsights } from '@/features/insights/insights';
import { useSettingsStore } from '@/features/settings/settingsStore';

const key = 'insights.focus';
const label = (id: string) => id.charAt(0).toUpperCase() + id.slice(1).replaceAll('_', ' ');
const options = [
  { value: 'off', label: 'Off' },
  { value: 'balanced', label: 'Balanced' },
  ...MUSCLES.map((value) => ({ value, label: label(value) })),
];

export function PlanSuggestions() {
  const query = useInsights();
  return <QueryState query={query}>{(data) => <Suggestions data={data} />}</QueryState>;
}
function Suggestions({ data }: { data: Awaited<ReturnType<typeof readInsights>> }) {
  const router = useRouter();
  const gym = useActiveEnvironment();
  const setting = useSettingsStore((state) => state.settings[key]);
  const chosen = MUSCLES.filter((m) => setting?.split(',').includes(m));
  const selected: string[] = chosen.length ? chosen : [setting === 'off' ? 'off' : 'balanced'];
  const [error, setError] = useState(false);
  async function choose(value: string) {
    try {
      setError(false);
      const next = selected.includes(value)
        ? chosen.filter((m) => m !== value)
        : [...chosen, value];
      await useSettingsStore
        .getState()
        .set(key, value === 'off' || value === 'balanced' ? value : next.join(',') || 'off');
    } catch {
      setError(true);
    }
  }
  const { items, routine, match } = suggest(
    data.catalog,
    data.plans,
    data.log,
    gym,
    chosen,
    data.now,
  );
  const [pick, setPick] = useState<(typeof items)[number]['exercise']>();
  const excluded = new Set(data.plans.filter((p) => p.exerciseId === pick?.id).map((p) => p.id));
  const available = [
    ...new Map(data.plans.filter((p) => !excluded.has(p.id)).map((p) => [p.id, p])).values(),
  ];
  function add(id: string) {
    if (pick) router.push({ pathname: '/routines/[id]', params: { id, addExercise: pick.id } });
  }
  return (
    <>
      <SectionHeader title="Exercise suggestions" />
      <AppText tone="muted">Choose muscles to find exercises for your routine.</AppText>
      <ChipGroup
        scrollable
        label="Muscle focus"
        options={options}
        selected={selected}
        onToggle={choose}
      />

      {error && <AppText>Could not save your choice. Try again.</AppText>}
      {!selected.includes('off') && (
        <>
          <AppText tone="muted">
            {gym?.name ?? 'Bodyweight only'} · Direct sets in the last 7 days
          </AppText>
          {!items.length && (
            <AppText>No matching exercises. Change your focus or gym to see more.</AppText>
          )}
          {items.map(({ exercise, muscle, count, recent }) => (
            <View key={exercise.id}>
              <ListRow
                title={exercise.name}
                leading={<ExerciseIcon id={exercise.iconId} />}
                subtitle={
                  label(muscle) + ' · ' + count + ' direct sets' + (recent ? ' · Recent work' : '')
                }
                onPress={() =>
                  router.push({ pathname: '/exercises/[id]', params: { id: exercise.id } })
                }
              />
              <Button label="Add to routine" onPress={() => setPick(exercise)} />
            </View>
          ))}
          {routine && match && (
            <ListRow
              title={routine.name}
              subtitle={'Already includes ' + match.exercise.name}
              onPress={() =>
                router.push({ pathname: '/routines/[id]', params: { id: routine.id } })
              }
            />
          )}
          <ActionSheet
            visible={!!pick}
            title={pick?.name ?? 'Add to routine'}
            description="Review your sets and save in the routine editor. Routines already containing this exercise are excluded."
            onClose={() => setPick(undefined)}
            actions={[
              { label: 'New routine', onPress: () => add('new') },
              ...available.map((p) => ({ label: p.name, onPress: () => add(p.id) })),
            ]}
          />
        </>
      )}
      <Preferences />
    </>
  );
}
