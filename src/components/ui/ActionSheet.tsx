import { Modal, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStyles, useTheme } from '@/design/theme';
import { maxContentWidth, radius, spacing, touchTarget, type Theme } from '@/design/tokens';

import { AppText } from './AppText';
import type { Icon } from './icons';
import { CheckIcon } from './icons';
import { PressableScale } from './PressableScale';

export interface SheetAction {
  label: string;
  onPress: () => void;
  icon?: Icon;
  destructive?: boolean;
  /** Marks the current choice in a list of options. */
  selected?: boolean;
  testID?: string;
}

export interface ActionSheetProps {
  visible: boolean;
  title: string;
  description?: string;
  actions: readonly SheetAction[];
  onClose: () => void;
}

/**
 * Secondary actions for one item, anchored to the bottom edge where a thumb reaches.
 * Choosing an action closes the sheet.
 */
export function ActionSheet({ visible, title, description, actions, onClose }: ActionSheetProps) {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close">
        <Pressable
          style={[styles.sheet, { paddingBottom: spacing.md + insets.bottom }]}
          onPress={() => undefined}
        >
          <AppText variant="label" tone="muted" style={styles.title} accessibilityRole="header">
            {title}
          </AppText>
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled">
            {description && <AppText style={styles.title}>{description}</AppText>}
            {actions.map((action) => {
              const color = action.destructive ? colors.danger : colors.text;
              return (
                <PressableScale
                  key={action.label}
                  accessibilityLabel={action.label}
                  accessibilityState={{ selected: action.selected }}
                  testID={action.testID}
                  style={styles.action}
                  onPress={() => {
                    onClose();
                    action.onPress();
                  }}
                >
                  {action.icon && <action.icon size={22} color={color} />}
                  <AppText
                    variant={action.selected ? 'bodyStrong' : 'body'}
                    tone={action.destructive ? 'danger' : 'default'}
                    style={styles.actionLabel}
                  >
                    {action.label}
                  </AppText>
                  {action.selected && <CheckIcon size={20} weight="bold" color={colors.accent} />}
                </PressableScale>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
    sheet: {
      maxHeight: '90%',
      width: '100%',
      maxWidth: maxContentWidth,
      alignSelf: 'center',
      paddingTop: spacing.lg,
      paddingHorizontal: spacing.xl,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    title: { paddingBottom: spacing.sm },
    action: {
      minHeight: touchTarget + spacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    actionLabel: { flex: 1 },
  });
