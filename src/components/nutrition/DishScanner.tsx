import { preview } from '@/features/nutrition/measures';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import WebView from 'react-native-webview';
import { AppText, Button, ListRow } from '@/components/ui';
import { prepareClassifier } from '@/features/nutrition/classifierAssets';
import { predict, suggestedFoods, type Prediction } from '@/features/nutrition/recognition';
import type { Food } from '@/features/nutrition/log';
import { useLibrary } from '@/features/nutrition/hooks';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { cacheKey, cached } from '@/features/nutrition/online';

type Props = { uri: string; pick: (food: Food) => void; search: (name: string) => void };
type Bundle = Awaited<ReturnType<typeof prepareClassifier>>;
const chunkSize = 256 * 1024;

function LocalEngine({
  uri,
  finish,
}: {
  uri: string;
  finish: (results: Prediction[] | null) => void;
}) {
  const [bundle, setBundle] = useState<Bundle>();
  const web = useRef<WebView<unknown>>(null);
  const cursor = useRef({ index: 0, offset: 0, data: '', loading: false });
  useEffect(() => {
    let alive = true;
    const timeout = setTimeout(() => {
      if (alive) finish(null);
    }, 45000);
    void prepareClassifier(uri)
      .then((b) => {
        if (alive) setBundle(b);
      })
      .catch(() => {
        if (alive) finish(null);
      });
    return () => {
      alive = false;
      clearTimeout(timeout);
    };
  }, [uri, finish]);

  async function receive(message: string) {
    try {
      const response: unknown = JSON.parse(message);
      if (response !== 'next') {
        finish(predict(response));
        return;
      }
      const state = cursor.current;
      if (!bundle || state.loading || state.index >= bundle.parts.length) throw Error();
      state.loading = true;
      if (!state.offset) state.data = await bundle.parts[state.index]!();
      const part = state.data.slice(state.offset, state.offset + chunkSize);
      if (!/^[A-Za-z0-9+/=]+$/.test(part)) throw Error();
      state.offset += part.length;
      const last = state.offset === state.data.length;
      if (last) {
        state.index++;
        state.offset = 0;
        state.data = '';
      }
      state.loading = false;
      web.current?.injectJavaScript(
        'window.pushPart(' + JSON.stringify(part) + ',' + String(last) + ');true;',
      );
    } catch {
      finish(null);
    }
  }
  return (
    <>
      <AppText accessibilityLiveRegion="polite">Identifying food on this device…</AppText>
      {bundle && (
        <View
          style={{ width: 1, height: 1, overflow: 'hidden' }}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <WebView<unknown>
            ref={web}
            source={bundle.source}
            originWhitelist={['*']}
            incognito
            allowFileAccess={false}
            javaScriptCanOpenWindowsAutomatically={false}
            domStorageEnabled={false}
            onShouldStartLoadWithRequest={(event) =>
              event.url === 'about:blank' || event.url.startsWith('data:text/html')
            }
            onMessage={(event) => void receive(event.nativeEvent.data)}
            onError={() => finish(null)}
            onRenderProcessGone={() => finish(null)}
            onContentProcessDidTerminate={() => finish(null)}
          />
        </View>
      )}
      <Button label="Skip analysis" variant="ghost" onPress={() => finish([])} />
    </>
  );
}

export function DishScanner({ uri, pick, search }: Props) {
  const [results, setResults] = useState<Prediction[] | null>();
  const [choice, select] = useState('');
  const { library } = useLibrary();
  const cache = useSettingsStore((s) => s.settings[cacheKey]);
  if (results === undefined) return <LocalEngine uri={uri} finish={setResults} />;
  if (results === null)
    return (
      <>
        <AppText>
          Could not run recognition on this device. Search by name or scan a barcode.
        </AppText>
        <Button label="Retry recognition" onPress={() => setResults(undefined)} />
      </>
    );
  if (!results.length || results[0]!.score < 0.15)
    return <AppText>No clear suggestion. Search by name below.</AppText>;
  const items = choice
    ? suggestedFoods(choice, [
        ...(library.data ?? []).map((r) => r.food),
        ...cached(cache).map((r) => r.food),
      ])
    : [];
  return (
    <>
      <AppText variant="bodyStrong">Possible dishes</AppText>
      <AppText variant="caption" tone="muted">
        Model scores compare 101 categories. Check the dish, ingredients and amount before logging.
      </AppText>
      {results.map(({ name, score }) => (
        <ListRow
          key={name}
          title={name}
          subtitle={Math.round(score * 100) + '% model score'}
          onPress={() => select(name)}
        />
      ))}
      {choice && (
        <>
          <AppText variant="bodyStrong">Choose the closest food</AppText>
          {items.map((food) => (
            <ListRow
              key={food.name + food.source}
              title={food.name}
              subtitle={preview(food)}
              onPress={() => pick(food)}
            />
          ))}
          <Button label={'Search for ' + choice} onPress={() => search(choice)} />
        </>
      )}
    </>
  );
}
