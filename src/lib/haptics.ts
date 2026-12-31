import * as Haptics from 'expo-haptics';

/**
 * Haptics are an extra, never the only feedback: many devices have them off or lack the
 * hardware, so every call is allowed to fail silently.
 */
const quietly = (action: () => Promise<void>) => {
  void Promise.resolve()
    .then(action)
    .catch(() => undefined);
};

/** A set was ticked, or something snapped into place. */
export const hapticTick = () =>
  quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));

/** Something finished: the rest timer ran out, a workout was saved. */
export const hapticSuccess = () =>
  quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

export const hapticWarning = () =>
  quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
