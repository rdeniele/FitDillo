import { View } from 'react-native';
import { AppText, IconButton, PressableScale } from '@/components/ui';
import { CaretLeftIcon, CaretRightIcon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { spacing, radius, touchTarget } from '@/design/tokens';
import { dayKey, formatDay } from '@/lib/time';
import { monthGrid, shiftMonth, dayActivity, type CalendarData } from '../calendar';

const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function MonthGrid({
  date,
  today,
  data,
  onSelect,
}: {
  date: Date;
  today: Date;
  data: CalendarData;
  onSelect: (next: Date) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton
          label="Previous month"
          icon={CaretLeftIcon}
          onPress={() => onSelect(shiftMonth(date, -1))}
        />
        <AppText variant="heading" accessibilityRole="header" align="center" style={{ flex: 1 }}>
          {months[date.getMonth()]} {date.getFullYear()}
        </AppText>
        <IconButton
          label="Next month"
          icon={CaretRightIcon}
          onPress={() => onSelect(shiftMonth(date, 1))}
        />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {weekdays.map((label) => (
          <AppText key={label} align="center" variant="caption" tone="muted" style={{ flex: 1 }}>
            {label}
          </AppText>
        ))}
      </View>
      {monthGrid(date).map((week, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {week.map((cell, j) => {
            if (!cell) return <View key={j} style={{ flex: 1 }} />;
            const key = dayKey(cell);
            const current = key === dayKey(today);
            const selected = key === dayKey(date);
            const { pending, sessions } = dayActivity(data, cell);
            const ink = selected ? colors.onAccent : colors.accent;
            return (
              <PressableScale
                key={j}
                testID={'date-' + key}
                accessibilityState={{ selected }}
                accessibilityLabel={[
                  formatDay(cell, true),
                  current ? 'today' : '',
                  pending.length ? pending.length + ' planned' : '',
                  sessions.length ? sessions.length + ' completed' : '',
                ]
                  .filter(Boolean)
                  .join(', ')}
                onPress={() => onSelect(cell)}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: touchTarget,
                  borderRadius: radius.md,
                  backgroundColor: selected ? colors.accent : 'transparent',
                  borderWidth: 1,
                  borderColor: current ? colors.accent : 'transparent',
                }}
              >
                <AppText variant="labelStrong" tabular tone={selected ? 'onAccent' : 'default'}>
                  {cell.getDate()}
                </AppText>
                <View style={{ flexDirection: 'row', height: 8, gap: 3, alignItems: 'center' }}>
                  {pending.length > 0 && (
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderWidth: 1.5,
                        borderColor: ink,
                        borderRadius: 4,
                      }}
                    />
                  )}
                  {sessions.length > 0 && (
                    <View style={{ width: 7, height: 7, backgroundColor: ink, borderRadius: 4 }} />
                  )}
                </View>
              </PressableScale>
            );
          })}
        </View>
      ))}
      <AppText variant="caption" tone="muted" align="center">
        ○ Planned ● Completed
      </AppText>
    </View>
  );
}
