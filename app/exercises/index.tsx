import { useRouter } from 'expo-router';

import { IconButton, Screen } from '@/components/ui';
import { PlusIcon } from '@/components/ui/icons';
import { ExerciseBrowser } from '@/features/exercises/components/ExerciseBrowser';
import { useGoBack } from '@/lib/navigation';

export default function ExerciseLibraryScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const create = (name = '') => router.push({ pathname: '/exercises/edit', params: { name } });

  return (
    <Screen
      title="Exercises"
      onBack={goBack}
      scroll={false}
      testID="exercises-screen"
      headerRight={
        <IconButton
          icon={PlusIcon}
          label="Create an exercise"
          tone="accent"
          onPress={() => create()}
          testID="exercise-create"
        />
      }
    >
      <ExerciseBrowser
        onSelect={(exercise) => router.push(`/exercises/${exercise.id}`)}
        onCreate={create}
      />
    </Screen>
  );
}
