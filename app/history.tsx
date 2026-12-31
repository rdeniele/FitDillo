import { useRouter } from 'expo-router';
import { FlatList, StyleSheet } from 'react-native';

import { Button, EmptyState, ErrorState, ListRow, LoadingState, Screen } from '@/components/ui';
import { TrophyIcon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens';
import { describeWorkoutSummary } from '@/features/workout/format';
import { useHistoryPages } from '@/features/workout/hooks';
import { useGoBack } from '@/lib/navigation';

export default function HistoryScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const { colors } = useTheme();
  const history = useHistoryPages();

  return (
    <Screen title="History" onBack={goBack} scroll={false} testID="history-screen">
      {history.isPending ? (
        <LoadingState label="Loading workouts" />
      ) : !history.data ? (
        <ErrorState onRetry={() => void history.refetch()} />
      ) : (
        <FlatList
          data={history.data.pages.flatMap((page) => page.items)}
          ListFooterComponent={
            history.hasNextPage ? (
              <Button
                label={
                  history.isFetchNextPageError ? 'Retry older workouts' : 'Show older workouts'
                }
                loading={history.isFetchingNextPage}
                onPress={() => void history.fetchNextPage()}
              />
            ) : undefined
          }
          keyExtractor={(workout) => workout.id}
          contentContainerStyle={styles.list}
          initialNumToRender={12}
          renderItem={({ item }) => (
            <ListRow
              title={item.name}
              subtitle={describeWorkoutSummary(item)}
              onPress={() => router.push(`/workout/${item.id}`)}
              accessibilityLabel={`${item.name}, ${describeWorkoutSummary(item)}${
                item.recordCount > 0 ? `, ${item.recordCount} new records` : ''
              }`}
              trailing={
                item.recordCount > 0 ? (
                  <TrophyIcon size={20} weight="fill" color={colors.accent} />
                ) : undefined
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState
              title="No workouts yet"
              message="Finished workouts are listed here, newest first."
            />
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
});
