import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarbellIcon, HouseIcon, UserIcon, type Icon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { fonts } from '@/design/tokens';
import type { TabId } from '@/features/settings/modules';
import { useVisibleTabs } from '@/features/settings/settingsStore';

/**
 * Destinations that exist today. Food and Schedule get an entry here when their modules
 * are built; until then `visibleTabs` never returns them.
 */
const TABS: { id: TabId; route: string; title: string; icon: Icon }[] = [
  { id: 'today', route: 'index', title: 'Today', icon: HouseIcon },
  { id: 'train', route: 'train', title: 'Workout', icon: BarbellIcon },
  { id: 'profile', route: 'profile', title: 'Profile', icon: UserIcon },
];

export default function TabsLayout() {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const visible = useVisibleTabs().split(',');

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Tabs are peers, so switching between them never animates.
        animation: 'none',
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 17 },
        tabBarStyle: {
          backgroundColor: colors.surface,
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
