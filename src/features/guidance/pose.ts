import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { analyze, type Frame } from './count';
const native =
  Platform.OS === 'android' && Number(Platform.Version) >= 27
    ? requireOptionalNativeModule<{ sample: (source: string) => Promise<Frame[]> }>('NourishPose')
    : null;
export const supportsPose = !!native;
export async function sampleClip() {
  if (!native) throw Error('Not installed');
  const picker = await import('expo-image-picker');
  const result = await picker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    allowsMultipleSelection: false,
  });
  const clip = result.assets?.[0];
  if (!clip) return;
  if ((clip.duration ?? 0) > 45000) throw Error('Too long');
  return analyze(await native.sample(clip.uri));
}
