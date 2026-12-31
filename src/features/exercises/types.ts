import { z } from 'zod';

export const TRACKING_TYPES = [
  'weight_reps',
  'reps_only',
  'weighted_bodyweight',
  'assisted_bodyweight',
  'duration',
  'distance_duration',
] as const;
export type TrackingType = (typeof TRACKING_TYPES)[number];

export const MUSCLES = [
  'chest',
  'lats',
  'upper_back',
  'traps',
  'lower_back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'glutes',
  'quads',
  'hamstrings',
  'calves',
  'adductors',
  'hip_flexors',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const DISCIPLINES = ['strength', 'calisthenics', 'cardio', 'mobility', 'yoga'] as const;
export type Discipline = (typeof DISCIPLINES)[number];

export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const MOVEMENT_PATTERNS = [
  'push_horizontal',
  'push_vertical',
  'pull_horizontal',
  'pull_vertical',
  'squat',
  'hinge',
  'lunge',
  'core',
  'isolation',
  'locomotion',
  'conditioning',
  'mobility',
] as const;
export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number];

export interface Exercise {
  iconId?: string;
  videoUrl?: string;
  id: string;
  name: string;
  aliases: string[];
  trackingType: TrackingType;
  discipline: string;
  movementPattern: string | null;
  difficulty: Difficulty | null;
  instructions: string;
  commonMistakes: string;
  safetyNotes: string;
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  /** Every item listed is needed. An empty list means bodyweight only. */
  equipmentIds: string[];
  isCustom: boolean;
  isFavorite: boolean;
  /** False until a qualified professional has reviewed the content. */
  isReviewed: boolean;
  source: string;
  license: string;
  archivedAt: number | null;
  /** When the exercise last appeared in a completed workout. */
  lastUsedAt: number | null;
}

export const videoLink = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return (
        /^https:\/\//i.test(value) &&
        url.protocol === 'https:' &&
        Boolean(url.hostname) &&
        !url.username &&
        !url.password
      );
    } catch {
      return false;
    }
  }, 'Enter an HTTPS video link or leave this empty.');

export const customExerciseSchema = z.object({
  iconId: z
    .string()
    .regex(/^[a-z_]+$/)
    .optional(),
  videoUrl: videoLink.optional(),
  secondaryMuscles: z
    .array(z.enum(MUSCLES))
    .max(6, 'Choose up to six supporting muscles.')
    .optional(),
  name: z
    .string()
    .trim()
    .min(1, 'Give the exercise a name.')
    .max(60, 'Keep the name under 60 characters.'),
  trackingType: z.enum(TRACKING_TYPES),
  primaryMuscles: z.array(z.enum(MUSCLES)).max(4, 'Choose up to four main muscles.'),
  equipmentIds: z.array(z.string()).max(6),
  instructions: z.string().trim().max(2000, 'Keep instructions under 2,000 characters.'),
});
export type CustomExerciseInput = z.infer<typeof customExerciseSchema>;
