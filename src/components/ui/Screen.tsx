import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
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
  /** Pinned below the content, above the bottom inset. Use for the screen's main action. */
  footer?: ReactNode;
  /** Set false when the content is its own scroller (a FlatList). */
  scroll?: boolean;
  /** Tab screens sit above the tab bar, which already covers the bottom inset. */
  insideTabs?: boolean;
  testID?: string;
}

export function Screen({
  children,
  title,
  onBack,
  headerRight,
  footer,
  scroll = true,
  insideTabs = false,
  testID,
}: ScreenProps) {
  const styles = useStyles(createStyles);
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
            <AppText
              variant="heading"
              numberOfLines={1}
              style={styles.headerTitle}
              accessibilityRole="header"
            >
              {title}
            </AppText>
            {headerRight}
          </View>
        )}
        {scroll ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, hasHeader && styles.contentUnderHeader]}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={styles.fill}>{children}</View>
        )}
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
      backgroundColor: colors.background,
    },
  });
