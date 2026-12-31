import { Modal } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Screen } from '@/components/ui';

import type { Exercise } from '../types';
import { ExerciseBrowser } from './ExerciseBrowser';

export interface ExercisePickerModalProps {
  visible: boolean;
  title?: string;
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}

/** Full-screen exercise chooser. Picking an exercise closes it. */
export function ExercisePickerModal({
  visible,
  title = 'Add exercise',
  onPick,
  onClose,
}: ExercisePickerModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {/* A modal is a separate native window, so it needs its own inset provider. */}
      <SafeAreaProvider>
        <Screen title={title} onBack={onClose} scroll={false} testID="exercise-picker">
          <ExerciseBrowser
            mode="pick"
            onSelect={(exercise) => {
              onPick(exercise);
              onClose();
            }}
          />
        </Screen>
      </SafeAreaProvider>
    </Modal>
  );
}
