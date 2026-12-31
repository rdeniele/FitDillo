import { useRouter, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  AppText,
  Button,
  ConfirmDialog,
  ErrorState,
  IconButton,
  ListRow,
  QueryState,
  Screen,
  SectionHeader,
  SegmentedControl,
} from '@/components/ui';
import { TrashIcon } from '@/components/ui/icons';
import { spacing } from '@/design/tokens';
import { useRoutines } from '@/features/routines/hooks';
import { useActiveWorkoutStore } from '@/features/workout/activeWorkoutStore';
import { dayActivity, type PlannedRoutine } from '@/features/workout/calendar';
import { useCalendar, useLocalToday, usePlanChange } from '@/features/workout/calendarHooks';
import { MonthGrid } from '@/features/workout/components/MonthGrid';
import { useStartWorkout } from '@/features/workout/useStartWorkout';
import { useGoBack } from '@/lib/navigation';
import { dayKey, formatDay, formatTimeOfDay } from '@/lib/time';

export default function CalendarScreen() {
  const back = useGoBack();
  const router = useRouter();
  const today = useLocalToday();
  const { day } = useLocalSearchParams<{ day?: string }>();
  const [date, setDate] = useState(() => {
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return today;
    const parsed = new Date(day + 'T00:00:00');
    return dayKey(parsed) === day ? parsed : today;
  });
  const [choosing, setChoosing] = useState(false);
  const [repeat, setRepeat] = useState<'once' | 'weekly'>('once');
  const [remove, setRemove] = useState<PlannedRoutine | null>(null);
  const calendar = useCalendar(date);
  const routines = useRoutines();
  const change = usePlanChange();
  const { start, starting } = useStartWorkout();
  const active = useActiveWorkoutStore((state) => state.workout);
  const saveError = useActiveWorkoutStore((state) => state.saveError);
  const isToday = dayKey(date) === dayKey(today);
  const canPlan = dayKey(date) >= dayKey(today);
  const select = (next: Date) => {
    setDate(next);
    setRepeat('once');
    setChoosing(false);
    if (!change.isPending) change.reset();
  };
  return (
    <Screen
      title="Calendar"
      onBack={back}
      testID="calendar-screen"
      headerRight={<Button variant="ghost" compact label="Today" onPress={() => select(today)} />}
    >
      <QueryState query={calendar}>
        {(data) => {
          const { pending, sessions, planned } = dayActivity(data, date);
          return (
            <>
              <MonthGrid data={data} date={date} today={today} onSelect={select} />
              <SectionHeader title={formatDay(date, true)} />
              {sessions.map((s) => (
                <ListRow
                  key={s.id}
                  title={s.name}
                  subtitle={'Completed · ' + formatTimeOfDay(s.endedAt)}
                  onPress={() => router.push(`/workout/${s.id}`)}
                />
              ))}
              {!sessions.length && !pending.length && (
                <AppText tone="muted">
                  {canPlan ? 'Nothing planned for this day.' : 'No workouts logged.'}
                </AppText>
              )}
              {pending.map((plan) => (
                <View key={plan.routineId} style={{ gap: spacing.sm }}>
                  <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <AppText variant="caption" tone="muted">
                        Planned
                      </AppText>
                      <AppText variant="heading">{plan.name}</AppText>
                    </View>
                    <IconButton
                      label={'Remove ' + plan.name + ' from this day'}
                      icon={TrashIcon}
                      disabled={change.isPending}
                      onPress={() => setRemove(plan)}
                    />
                  </View>
                  {isToday && !active && (
                    <Button
                      label="Start routine"
                      accessibilityLabel={'Start ' + plan.name}
                      disabled={starting || change.isPending}
                      onPress={() => void start(plan.routineId)}
                    />
                  )}
                </View>
              ))}
              {isToday && active && <Button label="Resume workout" onPress={() => void start()} />}
              {saveError && !active && <ErrorState message={saveError} />}
              {change.isError && (
                <ErrorState message="The calendar change could not be saved. Try again." />
              )}
              {canPlan && (
                <QueryState query={routines}>
                  {(list) => {
                    const available = list.filter(
                      (item) =>
                        !planned.some((p) => p.routineId === item.id) &&
                        !sessions.some((s) => s.routineId === item.id),
                    );
                    if (!available.length)
                      return (
                        <Button
                          label="Create routine"
                          onPress={() => router.push('/routines/new')}
                        />
                      );
                    return (
                      <>
                        {!choosing && (
                          <Button
                            label="Plan a routine"
                            loading={change.isPending}
                            onPress={() => setChoosing(true)}
                            testID="plan-routine"
                          />
                        )}
                        {choosing && (
                          <View style={{ gap: spacing.sm }}>
                            <SegmentedControl
                              label="Repeat plan"
                              value={repeat}
                              options={[
                                { value: 'once', label: 'Once' },
                                { value: 'weekly', label: 'Weekly × 4' },
                              ]}
                              onChange={setRepeat}
                            />
                            {repeat === 'weekly' && (
                              <AppText variant="caption" tone="muted">
                                Includes this date and the next three weeks. Existing dates stay
                                unchanged.
                              </AppText>
                            )}
                            <AppText variant="labelStrong">Choose a routine to schedule</AppText>
                            {available.map((item) => (
                              <ListRow
                                key={item.id}
                                title={item.name}
                                subtitle={item.exerciseNames.join(', ')}
                                accessibilityLabel={'Schedule ' + item.name}
                                testID={'plan-' + item.id}
                                onPress={() => {
                                  setChoosing(false);
                                  change.mutate({ date, routineId: item.id, action: repeat });
                                  setRepeat('once');
                                }}
                              />
                            ))}
                            <Button
                              label="Cancel"
                              variant="ghost"
                              onPress={() => setChoosing(false)}
                            />
                          </View>
                        )}
                      </>
                    );
                  }}
                </QueryState>
              )}
            </>
          );
        }}
      </QueryState>
      <ConfirmDialog
        visible={remove !== null}
        title="Remove plan?"
        message={`Remove ${remove?.name ?? ''} from ${formatDay(date, true)}? Other dates and saved workouts stay unchanged.`}
        confirmLabel="Remove"
        destructive
        onCancel={() => setRemove(null)}
        onConfirm={() => {
          if (remove) change.mutate({ date, routineId: remove.routineId, action: 'remove' });
          setRemove(null);
        }}
      />
    </Screen>
  );
}
