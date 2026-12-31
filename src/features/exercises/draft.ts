import type { CustomExerciseInput, Exercise } from './types';

/** Only editable fields are carried over. A duplicate never receives the source id. */
export function exerciseDraft(source: Exercise, duplicate: boolean) {
  const suffix = ' copy';
  // Leave room for the suffix without splitting a UTF-16 surrogate pair.
  const stem = source.name
    .slice(0, 60 - suffix.length)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trimEnd();
  const values: CustomExerciseInput = {
    name: duplicate ? stem + suffix : source.name,
    trackingType: source.trackingType,
    primaryMuscles: [...source.primaryMuscles],
    secondaryMuscles: [...source.secondaryMuscles],
    iconId: source.iconId,
    videoUrl: source.videoUrl ?? '',
    equipmentIds: [...source.equipmentIds],
    instructions: source.instructions,
  };
  return { id: duplicate ? undefined : source.id, values };
}
