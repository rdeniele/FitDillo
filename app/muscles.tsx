import { QueryState, Screen } from '@/components/ui';
import { Heatmap } from '@/features/workout/components/Heatmap';
import { useMuscleLog } from '@/features/workout/hooks';
import { useGoBack } from '@/lib/navigation';

export default function MusclesScreen() {
  const back = useGoBack();
  const query = useMuscleLog();
  return (
    <Screen title="Muscle activity" onBack={back} testID="muscle-activity">
      <QueryState query={query} loadingLabel="Reading training history">
        {(data) => <Heatmap {...data} />}
      </QueryState>
    </Screen>
  );
}
