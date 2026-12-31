import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import {
  AppText,
  Button,
  ChipGroup,
  ConfirmDialog,
  ErrorState,
  LoadingState,
  Screen,
  TextField,
} from '@/components/ui';
import {
  ENVIRONMENT_KINDS,
  type EnvironmentKind,
  type TrainingEnvironment,
} from '@/features/environments/environmentRepo';
import {
  useDeleteEnvironment,
  useEnvironments,
  useSaveEnvironment,
} from '@/features/environments/hooks';
import { EQUIPMENT } from '@/features/exercises/catalog';
import { describeLoads, parseLoads } from '@/features/environments/weights';
import { useProfileStore } from '@/features/profile/profileStore';
import { useGoBack } from '@/lib/navigation';

const KIND_OPTIONS = ENVIRONMENT_KINDS.map((kind) => ({ value: kind.id, label: kind.label }));
const EQUIPMENT_OPTIONS = EQUIPMENT.map((item) => ({ value: item.id, label: item.name }));

export default function EnvironmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack();
  const environments = useEnvironments();
  const isNew = id === 'new';
  const existing = environments.data?.find((environment) => environment.id === id);

  if (!isNew && environments.isPending) {
    return (
      <Screen title="Place" onBack={goBack}>
        <LoadingState />
      </Screen>
    );
  }
  if (!isNew && !existing) {
    return (
      <Screen title="Place" onBack={goBack}>
        <ErrorState message="This place no longer exists." />
      </Screen>
    );
  }
  // Keyed so the form starts from the loaded values rather than from an empty state.
  return <EnvironmentForm key={existing?.id ?? 'new'} existing={existing} />;
}

function EnvironmentForm({ existing }: { existing: TrainingEnvironment | undefined }) {
  const goBack = useGoBack();
  const save = useSaveEnvironment();
  const remove = useDeleteEnvironment();
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<EnvironmentKind>(existing?.kind ?? 'home');
  const [equipmentIds, setEquipmentIds] = useState<string[]>(existing?.equipmentIds ?? []);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const unit = useProfileStore((state) => state.profile.weightUnit);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const free = EQUIPMENT.filter(
    (item) =>
      kind !== 'bodyweight' && item.category === 'free_weights' && equipmentIds.includes(item.id),
  );
  const weightsKg: Record<string, number[]> = {};
  const invalid = new Set<string>();
  for (const { id } of free) {
    const original = existing?.weightsKg?.[id] ?? [];
    const text = drafts[id];
    const loads = text === undefined ? original : parseLoads(text, unit, original);
    if (loads) weightsKg[id] = loads;
    else invalid.add(id);
  }

  const submit = () =>
    save.mutate(
      { input: { name: name.trim(), kind, equipmentIds, weightsKg }, id: existing?.id },
      {
        onSuccess: (savedId) => {
          // The first place added becomes the selected one; later ones are opt-in.
          const profile = useProfileStore.getState();
          if (!existing && profile.profile.activeEnvironmentId === null) {
            void profile.update({ activeEnvironmentId: savedId }).catch(() => undefined);
          }
          goBack();
        },
      },
    );

  return (
    <Screen
      title={existing ? 'Edit place' : 'New place'}
      onBack={goBack}
      testID="environment-screen"
      footer={
        <>
          {(save.isError || remove.isError) && (
            <ErrorState message="That could not be saved. Try again." />
          )}
          <Button
            variant="primary"
            label="Save"
            disabled={name.trim() === '' || invalid.size > 0}
            loading={save.isPending}
            onPress={submit}
            testID="environment-save"
          />
        </>
      }
    >
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="Home, Fitness Zone, Lagoon park"
        maxLength={40}
        autoCapitalize="words"
        testID="environment-name"
      />

      <AppText variant="bodyStrong">Kind of place</AppText>
      <ChipGroup
        label="Kind of place"
        options={KIND_OPTIONS}
        selected={[kind]}
        onToggle={setKind}
      />

      {kind !== 'bodyweight' && (
        <>
          <AppText variant="bodyStrong">What is available there?</AppText>
          <AppText variant="label" tone="muted">
            Bodyweight exercises are always included.
          </AppText>
          <ChipGroup
            label="Available equipment"
            options={EQUIPMENT_OPTIONS}
            selected={equipmentIds}
            onToggle={(equipmentId) =>
              setEquipmentIds(
                equipmentIds.includes(equipmentId)
                  ? equipmentIds.filter((other) => other !== equipmentId)
                  : [...equipmentIds, equipmentId],
              )
            }
          />
        </>
      )}

      {free.length > 0 && (
        <>
          <AppText variant="bodyStrong">Available weights (optional)</AppText>
          <AppText tone="muted" variant="label">
            Separate weights with spaces. Enter each dumbbell individually and include the bar in
            barbell totals.
          </AppText>
          {free.map(({ id, name: label }) => (
            <TextField
              key={id}
              label={label + ' (' + unit + ')'}
              testID={'loads-' + id}
              placeholder="5 7.5 10 12.5"
              maxLength={500}
              value={drafts[id] ?? describeLoads(existing?.weightsKg?.[id] ?? [], unit)}
              error={invalid.has(id) ? 'Use positive weights separated by spaces.' : undefined}
              onChangeText={(text) => setDrafts((values) => ({ ...values, [id]: text }))}
            />
          ))}
        </>
      )}
      {existing && (
        <Button
          variant="danger"
          label="Delete this place"
          onPress={() => setConfirmDelete(true)}
          testID="environment-delete"
        />
      )}

      <ConfirmDialog
        visible={confirmDelete}
        title={`Delete ${existing?.name ?? 'this place'}?`}
        message="Your routines and past workouts are kept. They just stop being linked to this place."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (existing) remove.mutate(existing.id, { onSuccess: goBack });
        }}
      />
    </Screen>
  );
}
