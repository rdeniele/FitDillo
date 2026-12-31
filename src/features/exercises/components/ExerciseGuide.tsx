import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { Image, Linking, Modal, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppText, Button, ErrorState, LoadingState, PressableScale, Screen } from '@/components/ui';
import { BarbellIcon, PlayIcon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { useExercise } from '../hooks';
import { motionAssets } from '../motionAssets';
import { videoLink, type Exercise } from '../types';
import { MuscleMap } from './MuscleMap';

export function ExerciseIcon({ id, size = 46 }: { id?: string; size?: number }) {
  const art =
    id && Object.prototype.hasOwnProperty.call(motionAssets, id) ? motionAssets[id] : undefined;
  const style = { width: size, height: size, borderRadius: 12, backgroundColor: '#EAF3EB' };
  return art ? (
    <Image accessible={false} style={style} source={art.icon} />
  ) : (
    <View style={[style, { alignItems: 'center', justifyContent: 'center' }]}>
      <BarbellIcon size={size * 0.58} color="#103D32" />
    </View>
  );
}

function Clip({ source }: { source: number }) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  if (status === 'error')
    return <ErrorState message="Video unavailable. The written steps are below." />;
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      surfaceType="textureView"
      style={{
        width: '100%',
        maxWidth: 350,
        aspectRatio: 1,
        alignSelf: 'center',
        backgroundColor: '#EAF3EB',
      }}
    />
  );
}

export function ExerciseGuide({ exercise }: { exercise: Exercise }) {
  const steps = exercise.isCustom ? [] : exercise.instructions.trim().split(/\.\s+(?=[A-Z])/);
  const [playing, play] = useState(false);
  const [failed, fail] = useState(false);
  const { colors } = useTheme();
  const clip = exercise.isCustom ? undefined : motionAssets[exercise.id]?.video;
  const link = exercise.videoUrl;
  const valid = link && videoLink.safeParse(link).success;
  return (
    <>
      {clip !== undefined && (
        <>
          {playing && <Clip source={clip} />}
          <Button
            label={playing ? 'Close video' : 'Watch video guide'}
            onPress={() => play(!playing)}
            testID="exercise-video"
            icon={playing ? undefined : <PlayIcon size={20} weight="fill" color={colors.accent} />}
          />
          {playing && (
            <AppText variant="caption" tone="muted">
              Illustrated loop. Follow the written steps for details. Timing is illustrative.
            </AppText>
          )}
        </>
      )}
      {valid && (
        <Button
          label={'Open video on ' + new URL(link).hostname}
          onPress={() => {
            fail(false);
            void Linking.openURL(link).catch(() => fail(true));
          }}
        />
      )}
      {failed && (
        <ErrorState message="Could not open the link. Check your connection or edit this exercise." />
      )}
      {steps.length > 1 ? (
        <View style={{ gap: 12 }}>
          {steps.map((step, index) => (
            <View
              key={index}
              accessible
              style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}
            >
              <AppText variant="bodyStrong" tone="accent" tabular style={{ minWidth: 22 }}>
                {index + 1}.
              </AppText>
              <AppText style={{ flex: 1 }}>
                {step}
                {index < steps.length - 1 ? '.' : ''}
              </AppText>
            </View>
          ))}
        </View>
      ) : (
        <AppText>{exercise.instructions || 'No instructions added.'}</AppText>
      )}
      {exercise.isCustom && !valid && (
        <AppText tone="muted" variant="caption">
          Add a video link by editing this exercise in the library.
        </AppText>
      )}
      <MuscleMap
        key={exercise.id}
        autoFocus
        primary={exercise.primaryMuscles}
        secondary={exercise.secondaryMuscles}
      />
    </>
  );
}

function GuideSheet({ id, close }: { id: string; close: () => void }) {
  const { data, isPending, refetch } = useExercise(id);
  return (
    <Modal visible onRequestClose={close} animationType="slide">
      <SafeAreaProvider>
        <Screen title="Exercise guide" onBack={close} testID="exercise-guide">
          {isPending ? (
            <LoadingState />
          ) : !data ? (
            <ErrorState onRetry={() => void refetch()} />
          ) : (
            <>
              <AppText variant="title">{data.name}</AppText>
              <ExerciseGuide exercise={data} />
              {!data.isCustom && (
                <AppText tone="muted" variant="caption">
                  General guidance. Not professionally reviewed.
                </AppText>
              )}
              {data.commonMistakes && <AppText>Common mistakes · {data.commonMistakes}</AppText>}
              {data.safetyNotes && <AppText>{data.safetyNotes}</AppText>}
            </>
          )}
        </Screen>
      </SafeAreaProvider>
    </Modal>
  );
}

export function GuideButton({ id, name, iconId }: { id: string; name: string; iconId?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PressableScale
        accessibilityLabel={'Guide and muscles for ' + name}
        testID={'guide-' + id}
        onPress={() => setOpen(true)}
        style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
      >
        <ExerciseIcon id={iconId ?? id} size={44} />
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            right: 0,
            padding: 3,
            backgroundColor: '#103D32',
            borderRadius: 12,
          }}
        >
          <PlayIcon weight="fill" size={12} color="#FFCB56" />
        </View>
      </PressableScale>
      {open && <GuideSheet id={id} close={() => setOpen(false)} />}
    </>
  );
}

// Only custom exercises need a lookup for their chosen icon.
export function ExerciseBadge({ id, name }: { id: string; name: string }) {
  if (motionAssets[id]) return <GuideButton id={id} name={name} />;
  return <CustomBadge id={id} name={name} />;
}
function CustomBadge({ id, name }: { id: string; name: string }) {
  const { data } = useExercise(id);
  return <GuideButton id={id} name={name} iconId={data?.iconId} />;
}
