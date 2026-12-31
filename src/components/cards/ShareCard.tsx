import { useEffect, useRef, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import type Svg from 'react-native-svg';
import { ShareNetworkIcon } from 'phosphor-react-native/src/icons/ShareNetwork';
import { DownloadSimpleIcon } from 'phosphor-react-native/src/icons/DownloadSimple';
import { AppText, Button, ChipGroup, SegmentedControl } from '@/components/ui';
import { useTheme } from '@/design/theme';
import { exportCard } from '@/features/cards/export';
import type { CardData } from '@/features/cards/stats';
import { hapticSuccess, hapticWarning } from '@/lib/haptics';
import { Artwork, heights, type Format } from './Artwork';
import { PhotoPicker } from './PhotoPicker';

export function ShareCard({ data, privatePhoto }: { data: CardData; privatePhoto?: string }) {
  const svg = useRef<Svg>(null);
  const { colors } = useTheme();
  const [format, setFormat] = useState<Format>('Portrait');
  const [hidden, hide] = useState<string[]>([]);
  const [edit, setEdit] = useState(false);
  const [photo, setPhoto] = useState<string>();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!photo || ready) return;
    // Android SVG skips its load event for decoded images already cached by Fresco.
    let active = true;
    const timer = setTimeout(() => {
      if (Platform.OS === 'android')
        void Image.getSize(photo)
          .then(() => {
            if (active) setReady(true);
          })
          .catch(() => {
            if (active) setMessage('Remove this photo and try again.');
          });
    }, 1200);
    const timeout = setTimeout(() => {
      if (!ready) setMessage('Photo unavailable. Remove it to continue.');
    }, 10000);
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(timeout);
    };
  }, [photo, ready]);
  function choose(uri?: string) {
    setMessage('');
    setReady(false);
    setPhoto(uri);
  }
  const shown = (label: string) => !hidden.includes(label);
  const stats = data.stats.filter((m) => shown(m.label));
  const preview = {
    ...data,
    title: shown('Workout name') ? data.title : 'My workout',
    stats,
    date: shown('Date') ? data.date : '',
    muscles: shown('Muscles') ? data.muscles : undefined,
  };
  const labels = [
    ...data.stats.map((m) => m.label),
    'Date',
    ...(data.kind === 'Workout' ? ['Workout name'] : []),
    ...(data.muscles?.length ? ['Muscles'] : []),
  ];
  async function send(save: boolean) {
    if (!svg.current || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const ok = await exportCard(svg.current, heights[format], save);
      if (!ok) setMessage('Allow saving photos in Settings, then try again.');
      else if (save) {
        setMessage('Saved to gallery.');
        hapticSuccess();
      }
    } catch {
      hapticWarning();
      setMessage('Could not ' + (save ? 'save' : 'share') + ' this image. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  const disabled = busy || (!!photo && !ready);
  return (
    <View style={{ gap: 12 }}>
      <View pointerEvents={busy ? 'none' : 'auto'} style={{ gap: 12 }}>
        {photo ? (
          <Button label="Remove photo from card" onPress={() => choose()} />
        ) : privatePhoto?.startsWith('data:image/jpeg;base64,') ? (
          <Button label="Include private photo" onPress={() => choose(privatePhoto)} />
        ) : (
          <PhotoPicker change={choose} busyChanged={setBusy} />
        )}
        <SegmentedControl<Format>
          label="Image format"
          value={format}
          options={(Object.keys(heights) as Format[]).map((value) => ({ label: value, value }))}
          onChange={setFormat}
        />
        <View
          accessible
          accessibilityLabel={[
            preview.title,
            preview.date,
            ...stats.map((m) => m.label + ' ' + m.value),
            ...(preview.muscles ?? []),
          ].join(', ')}
          style={{
            alignSelf: 'center',
            width: '100%',
            maxWidth: format === 'Story' ? 280 : 440,
            aspectRatio: 1080 / heights[format],
            borderRadius: 16,
            overflow: 'hidden',
          }}
        >
          <Artwork
            data={preview}
            format={format}
            svgRef={svg}
            photo={photo}
            loaded={() => setReady(true)}
          />
        </View>
        <Button
          label={edit ? 'Done choosing stats' : 'Choose stats'}
          variant="ghost"
          onPress={() => setEdit(!edit)}
        />
        {edit && (
          <>
            <AppText tone="muted">Keep at least one statistic.</AppText>
            <ChipGroup
              label="Visible on image"
              selected={labels.filter(shown)}
              options={labels.map((value) => ({ label: value, value }))}
              onToggle={(label) => {
                if (stats.length === 1 && stats[0]?.label === label) return;
                hide(shown(label) ? [...hidden, label] : hidden.filter((h) => h !== label));
              }}
            />
          </>
        )}
      </View>
      {!!message && <AppText accessibilityRole="alert">{message}</AppText>}
      {Platform.OS === 'web' ? (
        <AppText>Open FitDillo on your phone to save or share.</AppText>
      ) : (
        <>
          <Button
            disabled={disabled}
            variant="primary"
            label="Share image"
            icon={<ShareNetworkIcon size={20} color={colors.onHighlight} />}
            onPress={() => void send(false)}
          />
          <Button
            disabled={disabled}
            label="Save to gallery"
            icon={<DownloadSimpleIcon size={20} color={colors.accent} />}
            onPress={() => void send(true)}
          />
        </>
      )}
    </View>
  );
}
