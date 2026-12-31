import { useEvent } from 'expo';
import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Platform, View, StyleSheet } from 'react-native';
import WebView from 'react-native-webview';

import { Button, ErrorState, LoadingState } from '@/components/ui';
import { PlayIcon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { appOrigin, youtubeDocument, type VideoSource } from '../videoSources';

type Events = { ready: () => void; fail: () => void };

function FilePlayer({ uri, ready, fail }: Events & { uri: string }) {
  // The hook owns the native player and releases it on unmount.
  const player = useVideoPlayer(uri, (p) => {
    p.staysActiveInBackground = false;
    p.showNowPlayingNotification = false;
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  useEffect(() => {
    if (status === 'readyToPlay') ready();
    if (status === 'error') fail();
  }, [status, ready, fail]);
  return (
    <VideoView
      player={player}
      nativeControls
      fullscreenOptions={{ enable: true }}
      allowsPictureInPicture={false}
      surfaceType="textureView"
      contentFit="contain"
      style={styles.frame}
    />
  );
}

type Embedded = Exclude<VideoSource, { type: 'file' }>;
function EmbeddedPlayer({ source, ready, fail }: Events & { source: Embedded }) {
  const key = source.type === 'youtube' ? source.id : source.uri;
  const youtube = source.type === 'youtube';
  const page = useMemo(
    () => (youtube ? { html: youtubeDocument(key), baseUrl: appOrigin + '/' } : { uri: key }),
    [key, youtube],
  );
  if (Platform.OS === 'web') {
    return (
      <iframe
        title="Exercise demonstration"
        allowFullScreen
        src={
          youtube
            ? 'https://www.youtube-nocookie.com/embed/' + key + '?playsinline=1&controls=1'
            : key
        }
        style={{ width: '100%', aspectRatio: '16/9', minHeight: 206, border: 0 }}
        onLoad={ready}
        onError={fail}
      />
    );
  }
  return (
    <WebView<object>
      source={page}
      style={styles.web}
      containerStyle={youtube ? styles.frame : styles.article}
      incognito
      allowsFullscreenVideo
      allowsInlineMediaPlayback
      allowsPictureInPictureMediaPlayback={false}
      mediaPlaybackRequiresUserAction
      javaScriptCanOpenWindowsAutomatically={false}
      allowsLinkPreview={false}
      allowFileAccess={false}
      mixedContentMode="never"
      onOpenWindow={(): void => {}}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={({ url, isTopFrame }) => {
        if (url === 'about:blank' || url === appOrigin + '/') return true;
        if (!url.startsWith('https://')) return false;
        try {
          const dest = new URL(url);
          if (!youtube) return dest.origin === new URL(key).origin || isTopFrame === false;
          return (
            isTopFrame !== true &&
            ['www.youtube.com', 'www.youtube-nocookie.com'].includes(dest.hostname) &&
            dest.pathname.startsWith('/embed/')
          );
        } catch {
          return false;
        }
      }}
      onMessage={
        youtube
          ? ({ nativeEvent }) => {
              if (nativeEvent.data === 'ready') ready();
              if (nativeEvent.data === 'error') fail();
            }
          : undefined
      }
      onLoad={youtube ? undefined : ready}
      onError={fail}
      onHttpError={({ nativeEvent }) => {
        if (nativeEvent.url === key) fail();
      }}
      onContentProcessDidTerminate={fail}
      onRenderProcessGone={fail}
      nestedScrollEnabled
      scrollEnabled={!youtube}
    />
  );
}

type State = 'closed' | 'loading' | 'ready' | 'error';
export function GuidePlayer({ source, title }: { source: VideoSource; title: string }) {
  const { colors } = useTheme();
  const [state, setState] = useState<State>('closed');
  const close = useCallback(() => setState('closed'), []);
  const ready = useCallback(() => setState((s) => (s === 'loading' ? 'ready' : s)), []);
  const fail = useCallback(() => setState((s) => (s === 'closed' ? 'closed' : 'error')), []);
  const open = state === 'ready' || state === 'loading';
  useFocusEffect(
    useCallback(() => {
      const listener = AppState.addEventListener('change', (value) => {
        if (value === 'background') close();
      });
      return () => {
        listener.remove();
        close();
      };
    }, [close]),
  );
  useEffect(() => {
    if (state !== 'loading') return;
    const timer = setTimeout(fail, 22000);
    return () => clearTimeout(timer);
  }, [fail, state]);
  return (
    <>
      {open && (
        <View>
          {source.type === 'file' ? (
            <FilePlayer uri={source.uri} ready={ready} fail={fail} />
          ) : (
            <EmbeddedPlayer source={source} ready={ready} fail={fail} />
          )}
          {state === 'loading' && <LoadingState label="Loading demonstration…" />}
        </View>
      )}
      {state === 'error' && (
        <ErrorState message="This video could not load. Check your connection, use the instructions below or open the source." />
      )}
      <Button
        testID="exercise-video"
        label={open ? 'Close player' : state === 'error' ? 'Retry demonstration' : title}
        icon={open ? undefined : <PlayIcon color={colors.accent} size={20} weight="fill" />}
        onPress={open ? close : () => setState('loading')}
      />
    </>
  );
}
const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 16 / 9, minHeight: 206, backgroundColor: '#000', flex: 0 },
  article: { height: 380, width: '100%', flex: 0 },
  web: { flex: 1 },
});
