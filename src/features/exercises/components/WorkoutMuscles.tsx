import { memo, useState } from 'react';
import { View } from 'react-native';
import { AppText, Button, LoadingState, ErrorState, PressableScale } from '@/components/ui';
import { useTheme } from '@/design/theme';
import { combinedMuscles } from '../anatomy';
import { useExercises } from '../hooks';
import { BodyDiagram, MuscleMap } from './MuscleMap';

type Props = { items: readonly { exerciseId: string }[] };
export const MusclePreview = memo(
  function MusclePreview({
    items,
    expanded,
    onToggle,
  }: Props & { expanded: boolean; onToggle: () => void }) {
    const { query } = useExercises();
    const { colors } = useTheme();
    const ids = new Set(items.map((e) => e.exerciseId));
    const muscles = combinedMuscles((query.data ?? []).filter((e) => ids.has(e.id)));
    const fills = new Map(muscles.primary.map((id) => [id, colors.accent]));
    for (const id of muscles.secondary) fills.set(id, colors.highlight);
    return (
      <PressableScale
        accessibilityLabel={expanded ? 'Hide muscle map' : 'View muscles worked'}
        accessibilityState={{ expanded }}
        testID="session-muscles"
        onPress={onToggle}
        style={{ width: 52 }}
      >
        <View pointerEvents="none">
          <BodyDiagram miniature focus={null} fills={fills} />
        </View>
      </PressableScale>
    );
  },
  (a, b) =>
    a.expanded === b.expanded &&
    a.onToggle === b.onToggle &&
    a.items.length === b.items.length &&
    a.items.every((item, i) => item.exerciseId === b.items[i]?.exerciseId),
);

export function SessionMuscles({ items }: Props) {
  return (
    <>
      <AppText variant="labelStrong">Muscles targeted by this workout</AppText>
      <Coverage items={items} />
    </>
  );
}
function Coverage({ items }: Props) {
  const { query } = useExercises();
  if (query.isPending) return <LoadingState />;
  if (!query.data) return <ErrorState onRetry={() => void query.refetch()} />;
  const ids = new Set(items.map((item) => item.exerciseId));
  const mapped = query.data.filter(
    (e) => ids.has(e.id) && (e.primaryMuscles.length || e.secondaryMuscles.length),
  );
  const muscles = combinedMuscles(mapped);
  return (
    <>
      {mapped.length < ids.size && (
        <AppText tone="muted">
          Muscle data available for {mapped.length} of {ids.size} exercises.
        </AppText>
      )}
      <MuscleMap {...muscles} autoFocus={muscles.primary.length === 1} />
    </>
  );
}

export function WorkoutMuscles({ items }: Props) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return (
    <>
      <Button
        variant="ghost"
        label={open ? 'Hide muscle map' : 'View muscles worked'}
        onPress={() => setOpen(!open)}
      />
      {open && <Coverage items={items} />}
    </>
  );
}
