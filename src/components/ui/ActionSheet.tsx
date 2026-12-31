import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import Animated, {
  useReducedMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Modal, View, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStyles, useTheme } from '@/design/theme';
import { maxContentWidth, radius, spacing, touchTarget, type Theme } from '@/design/tokens';

import { Reveal } from './Feedback';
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

  const reduced = useReducedMotion();
  const drag = useSharedValue(0);
  const translate = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() }] }));
  const pan = usePanGesture({
    onUpdate: (e) => {
      'worklet';
      if (!reduced) drag.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      'worklet';
      if (!e.canceled && (e.translationY > 88 || (e.velocityY > 850 && e.translationY > 16))) {
        scheduleOnRN(onClose);
      }
      drag.set(reduced ? 0 : withSpring(0, { duration: 400, dampingRatio: 1 }));
    },
  });
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <Animated.View
          accessibilityViewIsModal
          style={[styles.sheet, translate, { paddingBottom: spacing.md + insets.bottom }]}
        >
          <Reveal kind="sheet">
            <GestureDetector gesture={pan}>
              <View style={{ minHeight: 48, gap: 8 }}>
                <View
                  style={{
                    width: 40,
                    height: 4,
                    borderRadius: 4,
                    alignSelf: 'center',
                    backgroundColor: colors.borderStrong,
                  }}
                />
                <AppText
                  variant="label"
                  tone="muted"
                  style={styles.title}
                  accessibilityRole="header"
                >
                  {title}
                </AppText>
              </View>
            </GestureDetector>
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
          </Reveal>
        </Animated.View>
      </GestureHandlerRootView>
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
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      backgroundColor: colors.glass,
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
