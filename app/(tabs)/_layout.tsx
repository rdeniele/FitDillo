import { Tabs } from 'expo-router';
import {
  BottomTabBar,
  BottomTabBarHeightCallbackContext,
  type BottomTabBarProps,
} from 'expo-router/js-tabs';
import { useContext } from 'react';
import { View } from 'react-native';
import { WorkoutMiniBar } from '@/features/workout/components/WorkoutMiniBar';
import { ForkKnifeIcon } from 'phosphor-react-native/src/icons/ForkKnife';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarbellIcon, HouseIcon, UserIcon, type Icon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { fonts } from '@/design/tokens';
import type { TabId } from '@/features/settings/modules';
import { useVisibleTabs } from '@/features/settings/settingsStore';

/** Registered destinations. Module settings determine which tabs are visible. */
const TABS: { id: TabId; route: string; title: string; icon: Icon }[] = [
  { id: 'today', route: 'index', title: 'Today', icon: HouseIcon },
  { id: 'train', route: 'train', title: 'Workout', icon: BarbellIcon },
  { id: 'food', route: 'food', title: 'Nutrition', icon: ForkKnifeIcon },
  { id: 'profile', route: 'profile', title: 'Profile', icon: UserIcon },
];

function WorkoutTabs(props: BottomTabBarProps) {
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  return (
    <View onLayout={({ nativeEvent }) => reportHeight?.(nativeEvent.layout.height)}>
      <WorkoutMiniBar />
      <BottomTabBarHeightCallbackContext.Provider value={undefined}>
        <BottomTabBar {...props} />
      </BottomTabBarHeightCallbackContext.Provider>
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const visible = useVisibleTabs().split(',');

  return (
    <Tabs
      tabBar={(props) => <WorkoutTabs {...props} />}
      screenOptions={{
        headerShown: false,
        // Tabs are peers, so switching between them never animates.
        animation: 'none',
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 17 },
        tabBarStyle: {
          backgroundColor: colors.glass,
          borderTopColor: colors.border,
          height: 64 + bottom,
          paddingTop: 4,
          paddingBottom: 8 + bottom,
        },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {TABS.map(({ id, route, title, icon: TabIcon }) => (
        <Tabs.Screen
          key={id}
          name={route}
          options={{
            title,
            // A disabled module's tab is hidden, not removed: its data is untouched.
            href: visible.includes(id) ? undefined : null,
            tabBarIcon: ({ focused }) => (
              <TabIcon
                size={24}
                color={focused ? colors.accent : colors.textMuted}
                weight={focused ? 'fill' : 'regular'}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
