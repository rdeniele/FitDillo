import { Measurement } from '@/components/QuickValues';
import { useLocalToday } from '@/lib/useLocalToday';
import { useState } from 'react';
import { View, Image } from 'react-native';
import { PhotoPicker } from '@/components/cards/PhotoPicker';
import { ShareCard } from '@/components/cards/ShareCard';
import { useQuery } from '@tanstack/react-query';
import { getDb } from '@/db/client';
import { checkinCard } from '@/features/cards/stats';
import { useProfile } from '@/features/profile/profileStore';
import { useAcceptedPlan } from '@/features/fitness/store';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { targetsFor, goalsKey, readGoals } from '@/features/nutrition/goals';
import {
  Screen,
  AppText,
  Button,
  ConfirmDialog,
  QueryState,
  TextField,
  SectionHeader,
  ChipGroup,
} from '@/components/ui';
import { useGoBack } from '@/lib/navigation';
import { dayKey } from '@/lib/time';
import { useCheckins, usePhoto, fields, type Draft } from '@/features/checkins/hooks';

function Photo({ day }: { day: string }) {
  const query = usePhoto(day);
  return (
    <QueryState query={query}>
      {(row) =>
        row ? (
          <Image
            source={{ uri: row.photo }}
            accessibilityLabel={'Progress on ' + day}
            resizeMode="contain"
            style={{ width: '100%', height: 200 }}
          />
        ) : (
          <AppText>Photo unavailable</AppText>
        )
      }
    </QueryState>
  );
}

export default function CheckIns() {
  const back = useGoBack();
  const today = useLocalToday();
  const dates = [0, 1, 2, 3, 4, 5, 6].map((n) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);
    return {
      value: dayKey(d),
      label:
        n === 0
          ? 'Today'
          : n === 1
            ? 'Yesterday'
            : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    };
  });
  const { query, save, unit, display } = useCheckins();
  const [draft, setDraft] = useState<Draft>();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [remove, setRemove] = useState('');
  const [sharing, setSharing] = useState<string>();
  const [measurements, expand] = useState(false);
  const [picking, setPicking] = useState(false);
  if (sharing) return <CheckinSummary day={sharing} close={() => setSharing(undefined)} />;
  return (
    <Screen title="Check-ins" onBack={back}>
      {save.isError && (
        <AppText>
          Could not update check-ins. Use an unused date up to today and positive values for any
          measurements.
        </AppText>
      )}
      {draft ? (
        <View style={{ gap: 12 }}>
          <ChipGroup
            scrollable
            label="Recent dates"
            options={dates}
            selected={[draft.day]}
            onToggle={(day) => setDraft({ ...draft, day })}
          />
          <TextField
            label="Date (YYYY-MM-DD)"
            value={draft.day}
            onChangeText={(day) => setDraft({ ...draft, day })}
          />
          <AppText tone="muted">
            Photo and measurements are optional. Photos stay private unless you include one on the
            card.
          </AppText>
          {draft.photo ? (
            <>
              <Image
                accessibilityLabel="Selected photo"
                source={{ uri: draft.photo }}
                resizeMode="contain"
                style={{ height: 180 }}
              />
              <Button
                label="Remove photo"
                onPress={() => setDraft({ ...draft, photo: undefined })}
              />
            </>
          ) : (
            <PhotoPicker
              busyChanged={setPicking}
              change={(photo) => setDraft((old) => old && { ...old, photo })}
            />
          )}
          <Button
            label={measurements ? 'Hide measurements' : 'Add measurements'}
            onPress={() => expand(!measurements)}
          />
          {measurements &&
            fields.map((k) => (
              <Measurement
                step={0.5}
                choices={Array.from(
                  new Set([
                    ...(query.data ?? [])
                      .flatMap((row) =>
                        row[k] === null ? [] : [Number.parseFloat(display(k, row[k]))],
                      )
                      .slice(0, 3),
                    ...(k === 'weight'
                      ? unit(k) === 'kg'
                        ? [50, 60, 70, 80, 90]
                        : [110, 135, 155, 180, 200]
                      : unit(k) === 'cm'
                        ? [65, 75, 85, 95, 105]
                        : [26, 30, 34, 38, 42]),
                  ]),
                )}
                key={k}
                label={k.charAt(0).toUpperCase() + k.slice(1) + ' (' + unit(k) + ')'}
                value={draft[k] ?? ''}
                keyboardType="decimal-pad"
                onChangeText={(value) => setDraft({ ...draft, [k]: value })}
              />
            ))}
          {query.data?.some((row) => row.day === draft.day) && (
            <AppText tone="danger" accessibilityRole="alert">
              This date already has a check-in. Choose another day.
            </AppText>
          )}
          <Button
            label="Save check-in"
            variant="primary"
            disabled={picking || save.isPending || query.data?.some((row) => row.day === draft.day)}
            onPress={() =>
              save.mutate(draft, {
                onSuccess: () => {
                  setA(draft.day);
                  setSharing(draft.day);
                  setB('');
                  setDraft(undefined);
                },
              })
            }
          />
          <Button
            label="Cancel"
            disabled={save.isPending || picking}
            onPress={() => {
              save.reset();
              setDraft(undefined);
            }}
          />
        </View>
      ) : (
        <>
          <AppText tone="muted">
            One entry per day. Measurements and photos stay in the local diary.
          </AppText>
          <Button
            label="New check-in"
            variant="primary"
            onPress={() => {
              save.reset();

              expand(false);
              setDraft({ day: dayKey(today) });
            }}
          />
          <QueryState query={query}>
            {(rows) => {
              const target = rows.find((r) => r.day === a) ?? rows[0];
              if (!target) return <AppText>No check-ins yet.</AppText>;
              const others = rows.filter((r) => r.day !== target.day);
              const ref = others.find((r) => r.day === b) ?? others[0];
              const choices = rows.map((r) => ({ label: r.day, value: r.day }));
              return (
                <>
                  <SectionHeader title="Selected date" />
                  <ChipGroup
                    scrollable
                    label="Selected date"
                    options={choices}
                    selected={[target.day]}
                    onToggle={setA}
                  />
                  <Button label="View check-in card" onPress={() => setSharing(target.day)} />
                  {ref && (
                    <>
                      <SectionHeader title="Compare with" />
                      <ChipGroup
                        scrollable
                        label="Comparison date"
                        options={choices.filter((c) => c.value !== target.day)}
                        selected={[ref.day]}
                        onToggle={setB}
                      />
                    </>
                  )}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {[target, ref].map(
                      (row) =>
                        row && (
                          <View key={row.day} style={{ flex: 1, gap: 8 }}>
                            <AppText variant="bodyStrong">{row.day}</AppText>
                            {row.hasPhoto === 1 && <Photo day={row.day} />}
                            {fields.map((k) => (
                              <AppText key={k}>
                                {k} · {row[k] === null ? '—' : display(k, row[k])}
                              </AppText>
                            ))}
                          </View>
                        ),
                    )}
                  </View>
                  <Button
                    label={'Delete ' + target.day}
                    disabled={save.isPending}
                    onPress={() => setRemove(target.day)}
                  />
                </>
              );
            }}
          </QueryState>
          <ConfirmDialog
            visible={!!remove}
            title="Delete check-in?"
            message={'Remove measurements and photo for ' + remove + ' from the diary?'}
            confirmLabel="Delete"
            destructive
            onCancel={() => setRemove('')}
            onConfirm={() => {
              save.mutate(remove);
              setRemove('');
            }}
          />
        </>
      )}
    </Screen>
  );
}

function CheckinSummary({ day, close }: { day: string; close: () => void }) {
  const photo = usePhoto(day);
  const unit = useProfile().weightUnit;
  const plan = useAcceptedPlan();
  const goal = plan?.sessions.filter((s) => s.exercises.length).length ?? 0;
  const targets = targetsFor(
    readGoals(useSettingsStore((s) => s.settings[goalsKey])),
    plan?.nutrition,
  );
  const query = useQuery({
    queryKey: ['workouts', 'checkin-card', day, unit, goal, targets],
    queryFn: () => checkinCard(getDb(), day, unit, goal, targets),
    gcTime: 0,
    staleTime: 0,
  });
  return (
    <Screen
      title="Check-in summary"
      onBack={close}
      footer={<Button label="Done" onPress={close} />}
    >
      <QueryState query={query}>
        {(data) => <ShareCard data={data} privatePhoto={photo.data?.photo} />}
      </QueryState>
      <AppText tone="muted">
        Through the selected date. Training weeks start Monday. Goals use your current targets.
      </AppText>
    </Screen>
  );
}
