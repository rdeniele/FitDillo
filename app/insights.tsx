// Keep existing deep links working without a second report screen.
import { Redirect } from 'expo-router';
export default function LegacyInsights() {
  return <Redirect href="/fitness-plan?tab=progress" />;
}
