import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useStyles, useTheme } from '@/design/theme';
import { spacing, touchTarget, type Theme } from '@/design/tokens';

import { AppText } from './AppText';
import { CaretRightIcon } from './icons';
import { PressableScale } from './PressableScale';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  /** Replaces the default caret. Pass null for no trailing element. */
  trailing?: ReactNode;
  leading?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

/** A left-aligned entry with an optional second line. Rows are separated by hairlines. */
export function ListRow({
  title,
  subtitle,
  trailing,
  leading,
  onPress,
  accessibilityLabel,
  testID,
}: ListRowProps) {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();

  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="label" tone="muted" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing === undefined && onPress ? (
        <CaretRightIcon size={20} color={colors.textMuted} />
      ) : (
        trailing
      )}
    </>
  );

  if (!onPress) return <View style={styles.row}>{content}</View>;

  return (
    <PressableScale
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      onPress={onPress}
      testID={testID}
      style={styles.row}
    >
      {content}
    </PressableScale>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    row: {
      minHeight: touchTarget + spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    text: { flex: 1, gap: spacing.xs },
  });
