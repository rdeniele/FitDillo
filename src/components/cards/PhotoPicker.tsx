import { useState } from 'react';
import { Platform, View } from 'react-native';
import { AppText, Button } from '@/components/ui';

export function PhotoPicker({
  change,
  busyChanged,
}: {
  change: (photo: string) => void;
  busyChanged?: (busy: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  async function pick(camera: boolean) {
    if (busy) return;
    setBusy(true);
    busyChanged?.(true);
    setIssue('');
    try {
      const picker = await import('expo-image-picker');
      if (camera && !(await picker.requestCameraPermissionsAsync()).granted) {
        setIssue('Allow camera access in Settings or choose a photo.');
        return;
      }
      const result = await (camera ? picker.launchCameraAsync : picker.launchImageLibraryAsync)({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (result.canceled) return;
      const asset = result.assets[0]!;
      const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
      const { File } = await import('expo-file-system');
      const context = ImageManipulator.manipulate(asset.uri);
      try {
        if (Math.max(asset.width, asset.height) > 1280)
          context.resize(asset.width > asset.height ? { width: 1280 } : { height: 1280 });
        const image = await context.renderAsync();
        try {
          for (const compress of [0.78, 0.46]) {
            const { uri, base64 } = await image.saveAsync({
              format: SaveFormat.JPEG,
              base64: true,
              compress,
            });
            const file = new File(uri);
            if (file.exists) file.delete();
            if (base64?.startsWith('/9j/') && base64.length < 899950) {
              change('data:image/jpeg;base64,' + base64);
              return;
            }
          }
        } finally {
          image.release();
        }
      } finally {
        context.release();
      }
      setIssue('Try a smaller photo or continue without one.');
    } catch {
      setIssue('Could not load this photo. Try another or continue without one.');
    } finally {
      setBusy(false);
      busyChanged?.(false);
    }
  }
  if (Platform.OS === 'web') return null;
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button label="Take photo" disabled={busy} onPress={() => void pick(true)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Gallery" disabled={busy} onPress={() => void pick(false)} />
        </View>
      </View>
      {busy && <AppText>Preparing photo…</AppText>}
      {!!issue && (
        <AppText accessibilityRole="alert" tone="danger">
          {issue}
        </AppText>
      )}
    </>
  );
}
