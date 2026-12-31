import { PixelRatio, Platform } from 'react-native';
import type Svg from 'react-native-svg';

export async function exportCard(svg: Svg, height: number, save: boolean) {
  const ratio = Platform.OS === 'ios' ? PixelRatio.get() : 1;
  const png = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Render timed out')), 15000);
    svg.toDataURL(
      (data) => {
        clearTimeout(timer);
        if (data) resolve(data.replace(/\s/g, ''));
        else reject(Error('Render failed'));
      },
      { width: Math.round(1080 / ratio), height: Math.round(height / ratio) },
    );
  });
  const { File, Paths } = await import('expo-file-system');
  const file = new File(Paths.cache, 'FitDillo-' + Date.now() + '.png');
  function cleanup() {
    try {
      if (file.exists) file.delete();
    } catch {
      /* The OS may evict cached images. */
    }
  }
  let shared = false;
  try {
    file.create();
    file.write(png, { encoding: 'base64' });
    if (save && Platform.OS === 'android' && Number(Platform.Version) >= 30) {
      // Scoped MediaStore insert. No read access to the user's library.
      const { Asset } = await import('expo-media-library');
      await Asset.create(file.uri);
    } else if (save) {
      const library = await import('expo-media-library/legacy');
      if (!(await library.requestPermissionsAsync(true, [])).granted) return false;
      await library.saveToLibraryAsync(file.uri);
    } else {
      const sharing = await import('expo-sharing');
      if (!(await sharing.isAvailableAsync())) throw Error('Sharing unavailable');
      await sharing.shareAsync(file.uri, {
        mimeType: 'image/png',
        UTI: 'public.png',
        dialogTitle: 'Share FitDillo card',
      });
      shared = true;
    }
    return true;
  } finally {
    // Android chooser may finish before the receiving app reads the URI.
    if (shared && Platform.OS === 'android') setTimeout(cleanup, 120000);
    else cleanup();
  }
}
