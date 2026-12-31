import { useState } from 'react';
import { Image, Platform } from 'react-native';
import * as Picker from 'expo-image-picker';
import { AppText, Button } from '@/components/ui';
import { PhotoMatch } from './PhotoMatch';
import { DishScanner } from './DishScanner';
import type { Food } from '@/features/nutrition/log';

export function MealReference({
  uri,
  change,
  review,
  name,
  grams,
  pick,
  search,
}: {
  search: (name: string) => void;
  name?: string;
  grams?: number;
  pick: (food: Food, grams?: number) => void;
  uri?: string;
  change: (next?: string) => void;
  review: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function choose(camera: boolean) {
    setBusy(true);
    setError('');
    try {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
        setError('Camera permission is unavailable. Choose an existing photo instead.');
        return;
      }
      const options: Picker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.65 };
      const result = camera
        ? await Picker.launchCameraAsync(options)
        : await Picker.launchImageLibraryAsync(options);
      if (!result.canceled) {
        const selected = result.assets[0];
        if (!selected || !/^(file:|content:|blob:|data:image)/i.test(selected.uri)) throw Error();
        change(selected.uri);
        setOpen(false);
      }
    } catch {
      setError('Could not open this image. Try a local photo or log manually.');
    } finally {
      setBusy(false);
    }
  }
  if (uri)
    return (
      <>
        <Image
          accessibilityLabel="Meal photo reference"
          source={{ uri }}
          style={{ width: '100%', height: 180 }}
          resizeMode="contain"
          onError={() => setError('Photo preview unavailable.')}
        />
        {error && <AppText>{error}</AppText>}
        <AppText>
          {review
            ? 'Check the food and portion. Save only when ready.'
            : 'A photo alone cannot determine the weight.'}
        </AppText>
        <Button
          label="Remove reference photo"
          variant="ghost"
          onPress={() => {
            setError('');
            change();
          }}
        />
        {Platform.OS !== 'web' && !review && (
          <DishScanner key={uri} uri={uri} pick={pick} search={search} />
        )}
        {Platform.OS !== 'web' && (
          <PhotoMatch key={uri} uri={uri} name={name} grams={grams} pick={pick} />
        )}
      </>
    );
  if (review) return null;
  if (!open)
    return <Button label="Scan a meal photo" variant="ghost" onPress={() => setOpen(true)} />;
  return (
    <>
      <AppText>
        Center a single dish in the frame. On mobile, a local model suggests foods without training.
        Some regional dishes are outside its 101 categories. FitDillo does not upload photos or
        attach them to your diary. Temporary files may remain in the device cache.
      </AppText>
      {error && <AppText>{error}</AppText>}
      {Platform.OS !== 'web' && (
        <Button label="Take photo" disabled={busy} onPress={() => choose(true)} />
      )}
      <Button label="Choose photo" disabled={busy} onPress={() => choose(false)} />
      <Button label="Skip photo" disabled={busy} onPress={() => setOpen(false)} />
      {Platform.OS !== 'web' && <PhotoMatch pick={pick} />}
    </>
  );
}
