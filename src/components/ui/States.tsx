import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens';

import { AppText } from './AppText';
import { Button } from './Button';
import { Reveal } from './Feedback';

/** The one loading presentation used across the app. */
export function LoadingState({ label = 'Loading' }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.centered} accessibilityRole="progressbar" accessibilityLabel={label}>
      <View style={{ width: '100%', gap: 8 }}>
        {[100, 68].map((w) => (
          <View
            key={w}
            style={{
              height: 12,
              width: w === 100 ? '100%' : '68%',
              borderRadius: 8,
              backgroundColor: colors.surfaceMuted,
            }}
          />
        ))}
      </View>
      <ActivityIndicator color={colors.accent} />
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
    </View>
  );
}

/** The one empty presentation: what belongs here, and the action that fills it. */
export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.block}>
      <AppText variant="bodyStrong">{title}</AppText>
      {message ? (
        <AppText variant="label" tone="muted">
          {message}
        </AppText>
      ) : null}
      {action}
    </View>
  );
}

/** The one error presentation: what went wrong in plain words, and a way to retry. */
export function ErrorState({
  message = 'Something went wrong reading your data.',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <Reveal kind="error">
      <View style={styles.block} accessibilityRole="alert">
        <AppText variant="bodyStrong" tone="danger">
          {message}
        </AppText>
        {onRetry && <Button label="Try again" onPress={onRetry} compact />}
      </View>
    </Reveal>
  );
}

export interface QueryStateProps<T> {
  query: UseQueryResult<T>;
  /** Rendered instead of children when `isEmpty(data)` is true. */
  empty?: ReactNode;
  isEmpty?: (data: T) => boolean;
  loadingLabel?: string;
  children: (data: T) => ReactNode;
}

/** Gives every data-backed view the same loading, error and empty behaviour. */
export function QueryState<T>({
  query,
  empty,
  isEmpty,
  loadingLabel,
  children,
}: QueryStateProps<T>) {
  if (query.isPending) return <LoadingState label={loadingLabel} />;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  if (empty && isEmpty?.(query.data)) return <>{empty}</>;
  return <>{children(query.data)}</>;
}

const styles = StyleSheet.create({
  centered: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  block: { paddingVertical: spacing.md, gap: spacing.sm, alignItems: 'flex-start' },
});
