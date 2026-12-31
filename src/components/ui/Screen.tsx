import { useMemo, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  Animated,
  StyleSheet,
  View,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useStyles } from '@/design/theme';
import { maxContentWidth, spacing, touchTarget, type Theme } from '@/design/tokens';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { CaretLeftIcon } from './icons';

export interface ScreenProps {
  children: ReactNode;
  /** Shown in the header bar. Tab roots omit it and render their own large title. */
  title?: string;
  /** Adds a back control to the header. */
  onBack?: () => void;
  headerRight?: ReactNode;
  toolbar?: ReactNode;
  /** Pinned below the content, above the bottom inset. Use for the screen's main action. */
  footer?: ReactNode;
  floating?: ReactNode;
  /** Set false when the content is its own scroller (a FlatList). */
  scroll?: boolean;
  /** Tab screens sit above the tab bar, which already covers the bottom inset. */
  insideTabs?: boolean;
  testID?: string;
  onRefresh?: () => Promise<unknown>;
}

export function Screen({
  children,
  title,
  onBack,
  headerRight,
  toolbar,
  footer,
  floating,
  scroll = true,
  insideTabs = false,
  testID,
  onRefresh,
}: ScreenProps) {
  const [refreshing, setRefreshing] = useState(false);
  const styles = useStyles(createStyles);
  const [offset] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  const scrollEvent = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: offset } } }], {
        useNativeDriver: true,
      }),
    [offset],
  );
  const hasHeader = Boolean(title || onBack || headerRight);
  const edges: Edge[] = insideTabs ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom'];

  return (
    <SafeAreaView style={styles.safeArea} edges={edges} testID={testID}>
      <KeyboardAvoidingView
        style={styles.column}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {hasHeader && (
          <View style={styles.header}>
            {onBack ? (
              <IconButton icon={CaretLeftIcon} label="Back" onPress={onBack} testID="back" />
            ) : (
              <View style={styles.headerInset} />
            )}
            <Animated.View
              style={[
                styles.headerTitle,
                scroll &&
                  !reduced && {
                    transform: [
                      {
                        scale: offset.interpolate({
                          inputRange: [0, 64],
                          outputRange: [1, 0.92],
                          extrapolate: 'clamp',
                        }),
                      },
                    ],
                    transformOrigin: 'left center',
                  },
              ]}
            >
              <AppText
                variant="heading"
                numberOfLines={1}

                accessibilityRole="header"
              >
                {title}
              </AppText>
            </Animated.View>
            {headerRight}
            {scroll && !reduced && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.divider,
                  {
                    opacity: offset.interpolate({
                      inputRange: [0, 16],
                      outputRange: [0, 1],
                      extrapolate: 'clamp',
                    }),
                  },
                ]}
              />
            )}
          </View>
        )}
        {toolbar && (
          <View style={{ paddingHorizontal: spacing.xl, paddingVertical: spacing.sm }}>
            {toolbar}
          </View>
        )}
        {scroll ? (
          <Animated.ScrollView
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    void onRefresh().finally(() => setRefreshing(false));
                  }}
                />
              ) : undefined
            }
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            scrollEventThrottle={16}
            onScroll={hasHeader && !reduced ? scrollEvent : undefined}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.content,
              hasHeader && styles.contentUnderHeader,
              !!floating && { paddingBottom: 96 },
            ]}
          >
            {children}
          </Animated.ScrollView>
        ) : (
          <View style={styles.fill}>{children}</View>
        )}
        {floating}
        {footer && <View style={styles.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    column: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' },
    fill: { flex: 1 },
    header: {
      minHeight: touchTarget + spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.xs,
      gap: spacing.xs,
    },
    divider: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border,
    },
    headerInset: { width: spacing.md },
    headerTitle: { flex: 1 },
    content: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      paddingBottom: spacing.xxxl,
      gap: spacing.lg,
    },
    contentUnderHeader: { paddingTop: spacing.sm },
    footer: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
      gap: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      backgroundColor: colors.glass,
    },
  });
