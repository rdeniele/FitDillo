import { useReducedMotion } from 'react-native-reanimated';
import { formGuide } from '../formGuides';
import { customVideo, exerciseVideo } from '../videoSources';
import { GuidePlayer } from './GuidePlayer';
import { useState } from 'react';
import { Image, Linking, Modal, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppText, Button, ErrorState, LoadingState, PressableScale, Screen } from '@/components/ui';
import { BarbellIcon, PlayIcon } from '@/components/ui/icons';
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

export function ExerciseGuide({ exercise }: { exercise: Exercise }) {
  const steps = exercise.isCustom ? [] : exercise.instructions.trim().split(/\.\s+(?=[A-Z])/);
  const [failed, fail] = useState(false);
  const guide = exercise.isCustom ? undefined : formGuide(exercise.id);
  const link = exercise.isCustom ? exercise.videoUrl : guide?.url;
  const valid = link && videoLink.safeParse(link).success;
  const video = exercise.isCustom ? customVideo(link) : exerciseVideo(exercise.id);
  const playable = video && !(Platform.OS === 'web' && video.type === 'publisher');
  const title = guide?.kind === 'animation' ? 'View animated demo' : 'Watch form video';
  return (
    <>
      {!exercise.isCustom && (
        <AppText tone="muted" variant="caption">
          Start with a comfortable range and light effort. Stop if you feel pain. Ask a qualified
          trainer if you are unsure about your form.
        </AppText>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <ExerciseIcon id={exercise.iconId ?? exercise.id} size={80} />
        <View style={{ flex: 1, gap: 4 }}>
          <AppText variant="bodyStrong">
            {guide?.publisher ?? (valid ? new URL(link).hostname : 'Form guide')}
          </AppText>
          <AppText tone="muted" variant="caption">
            {video?.type === 'youtube'
              ? 'YouTube · Internet required'
              : valid
                ? 'Internet required for demonstration'
                : 'Offline instructions'}
          </AppText>
          {guide && exercise.id === 'bodyweight_good_morning' && (
            <AppText tone="muted" variant="caption">
              Hip hinge demo. Hand placement may differ.
            </AppText>
          )}
        </View>
      </View>
      {video && playable && <GuidePlayer source={video} key={link} title={title} />}
      {valid && (
        <Button
          testID="exercise-source"
          variant={playable ? 'ghost' : 'secondary'}
          label={playable ? 'Open source in browser' : 'Open guide in browser'}
          onPress={() => {
            fail(false);
            void Linking.openURL(link).catch(() => fail(true));
          }}
        />
      )}
      {failed && (
        <ErrorState message="Could not open this guide. Try again or use the written steps below." />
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
  const reduced = useReducedMotion();
  const { data, isPending, refetch } = useExercise(id);
  return (
    <Modal visible onRequestClose={close} animationType={reduced ? 'none' : 'slide'}>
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
        {formGuide(id) && (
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
        )}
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
