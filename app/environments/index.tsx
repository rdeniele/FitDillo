import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  ListRow,
  QueryState,
  Screen,
} from '@/components/ui';
import { CheckIcon, PencilSimpleIcon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import {
  environmentKindLabel,
  type TrainingEnvironment,
} from '@/features/environments/environmentRepo';
import { useEnvironments } from '@/features/environments/hooks';
import { useProfile, useProfileStore } from '@/features/profile/profileStore';
import { useGoBack } from '@/lib/navigation';

function describeEnvironment(environment: TrainingEnvironment): string {
  const count = environment.equipmentIds.length;
  const equipment = count === 0 ? 'Bodyweight only' : `${count} equipment`;
  return `${environmentKindLabel(environment.kind)} · ${equipment}`;
}

/** Choose where you are training now, and manage the places you train. */
export default function EnvironmentsScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const { colors } = useTheme();
  const environments = useEnvironments();
  const activeId = useProfile().activeEnvironmentId;
  const [saveFailed, setSaveFailed] = useState(false);

  const select = (id: string | null) => {
    setSaveFailed(false);
    useProfileStore
      .getState()
      .update({ activeEnvironmentId: id })
      .catch(() => setSaveFailed(true));
  };

  return (
    <Screen
      title="Where you train"
      onBack={goBack}
      testID="environments-screen"
      footer={
        <Button
          label="Add a place"
          onPress={() => router.push('/environments/new')}
          testID="environment-add"
        />
      }
    >
      <AppText tone="muted">
        The selected place decides which exercises the &quot;my equipment&quot; filter shows.
        Changing it never alters your routines or past workouts.
      </AppText>
      {saveFailed && <ErrorState message="That change could not be saved. Try again." />}

      <QueryState
        query={environments}
        isEmpty={(list) => list.length === 0}
        empty={
          <EmptyState
            title="No places yet"
            message="Add your home setup, your gym or a park to filter exercises by what is there."
          />
        }
      >
        {(list) => (
          <View accessibilityRole="radiogroup">
            {list.map((environment) => {
              const selected = environment.id === activeId;
              return (
                <ListRow
                  key={environment.id}
                  title={environment.name}
                  subtitle={describeEnvironment(environment)}
                  accessibilityLabel={`${environment.name}${selected ? ', selected' : ''}. Train here`}
                  onPress={() => select(environment.id)}
                  testID={`environment-${environment.name}`}
                  leading={
                    <CheckIcon
                      size={20}
                      weight="bold"
                      color={selected ? colors.accent : 'transparent'}
                    />
                  }
                  trailing={
                    <IconButton
                      icon={PencilSimpleIcon}
                      label={`Edit ${environment.name}`}
                      tone="muted"
                      onPress={() => router.push(`/environments/${environment.id}`)}
                    />
                  }
                />
              );
            })}
            <ListRow
              title="No particular place"
              subtitle="Do not filter exercises by equipment"
              accessibilityLabel={`No particular place${activeId === null ? ', selected' : ''}`}
              onPress={() => select(null)}
              leading={
                <CheckIcon
                  size={20}
                  weight="bold"
                  color={activeId === null ? colors.accent : 'transparent'}
                />
              }
              trailing={null}
            />
          </View>
        )}
      </QueryState>
    </Screen>
  );
}
