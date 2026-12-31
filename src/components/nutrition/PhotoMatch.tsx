import { useState, useRef, useEffect } from 'react';
import { AppText, Button } from '@/components/ui';
import {
  readExamples,
  remember,
  photoKey,
  matchExample,
  type Example,
} from '@/features/nutrition/photo';
import { extract } from '@/features/nutrition/photo.nativeImage';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { useLibrary } from '@/features/nutrition/hooks';
import { foods, type Food } from '@/features/nutrition/log';
import { cached, cacheKey } from '@/features/nutrition/online';
import { searchReference } from '@/features/nutrition/reference';

export function PhotoMatch({
  uri,
  name,
  grams,
  pick,
}: {
  uri?: string;
  name?: string;
  grams?: number;
  pick: (food: Food, grams?: number) => void;
}) {
  const { library } = useLibrary();
  const examples = useSettingsStore((s) => s.settings[photoKey]);
  const items = readExamples(examples);
  const products = cached(useSettingsStore((s) => s.settings[cacheKey]));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [match, setMatch] = useState<ReturnType<typeof matchExample>>();
  useEffect(() => {
    const saved = readExamples(examples);
    if (!uri || name || !saved.length) return;
    let current = true;
    void extract(uri)
      .then((bins) => {
        if (!current) return;
        const label = matchExample(bins, saved);
        setMatch(label);
        setMessage(label ? '' : 'No clear match. Choose a food manually.');
      })
      .catch(() => {
        if (current) setMessage('Unable to match this photo. Choose a food manually.');
      });
    return () => {
      current = false;
    };
  }, [uri, name, examples]);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const candidates = [
    ...foods,
    ...products.map((p) => p.food),
    ...(match ? searchReference(match.name.replace('Hot dog · ', 'Hot dog ')) : []),
    ...(library.data ?? []).map((row) => row.food),
  ].filter((f) => f.name === match?.name);
  const found = candidates.length === 1 ? candidates[0] : undefined;
  async function save(next: Example[]) {
    await useSettingsStore.getState().set(photoKey, JSON.stringify(next));
  }
  async function run() {
    setBusy(true);
    setMessage('');
    setMatch(undefined);
    try {
      if (!uri) {
        await save([]);
        setMessage('Examples cleared.');
        return;
      }
      const bins = await extract(uri);
      if (!active.current) return;
      if (name) {
        await save(remember(items, { name, bins, grams }));
        setMessage('Example saved on device.');
      } else {
        const label = matchExample(bins, items);
        if (label) setMatch(label);
        else setMessage('No clear match. Choose a food manually.');
      }
    } catch {
      setMessage('Photo matching unavailable. You can still log manually.');
    } finally {
      setBusy(false);
    }
  }
  if (!items.length && !name && !message) return null;
  return (
    <>
      <AppText variant="caption" tone="muted">
        {name
          ? 'Save the name, portion and color summary on device. Only the last 40 examples are kept.'
          : 'Personal matches compare colors only. Similar dishes or backgrounds can give incorrect suggestions. Check the food and weight.'}
      </AppText>
      {message && <AppText>{message}</AppText>}
      {match &&
        (found ? (
          <>
            <AppText>
              {match.distance <= 0.1 ? 'Close color match' : 'Possible color match'}
              {match.grams ? ' · Prior serving ' + match.grams + ' g' : ''}
            </AppText>
            <Button label={'Review ' + found.name} onPress={() => pick(found, match.grams)} />
          </>
        ) : (
          <AppText>Choose manually. No unique food for this label.</AppText>
        ))}
      {(uri || items.length > 0) && (
        <Button
          disabled={busy}
          label={
            uri
              ? name
                ? 'Remember as ' + name
                : 'Find personal match'
              : 'Forget all examples (' + items.length + ')'
          }
          onPress={run}
        />
      )}
    </>
  );
}
