import type { Difficulty, Muscle, TrackingType } from './types';

/** Which values a set records for each tracking method, in input order. */
export type SetField = 'weight' | 'reps' | 'duration' | 'distance';

export const TRACKING_FIELDS: Record<TrackingType, readonly SetField[]> = {
  weight_reps: ['weight', 'reps'],
  reps_only: ['reps'],
  weighted_bodyweight: ['weight', 'reps'],
  assisted_bodyweight: ['weight', 'reps'],
  duration: ['duration'],
  distance_duration: ['distance', 'duration'],
};

export const TRACKING_LABELS: Record<TrackingType, string> = {
  weight_reps: 'Weight and reps',
  reps_only: 'Reps only',
  weighted_bodyweight: 'Bodyweight, optional added weight',
  assisted_bodyweight: 'Assisted bodyweight',
  duration: 'Duration',
  distance_duration: 'Distance and duration',
};

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Chest',
  lats: 'Lats',
  upper_back: 'Upper back',
  traps: 'Traps',
  lower_back: 'Lower back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
  adductors: 'Adductors',
  hip_flexors: 'Hip flexors',
};

/** Coarse groups used for filtering; detail views show the specific muscles. */
export const MUSCLE_GROUPS = [
  { id: 'chest', label: 'Chest', muscles: ['chest'] },
  { id: 'back', label: 'Back', muscles: ['lats', 'upper_back', 'traps', 'lower_back'] },
  { id: 'shoulders', label: 'Shoulders', muscles: ['shoulders'] },
  { id: 'arms', label: 'Arms', muscles: ['biceps', 'triceps', 'forearms'] },
  { id: 'core', label: 'Core', muscles: ['abs', 'obliques', 'hip_flexors'] },
  { id: 'legs', label: 'Legs', muscles: ['quads', 'hamstrings', 'calves', 'adductors'] },
  { id: 'glutes', label: 'Glutes', muscles: ['glutes'] },
] as const satisfies readonly { id: string; label: string; muscles: readonly Muscle[] }[];
export type MuscleGroupId = (typeof MUSCLE_GROUPS)[number]['id'];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export const DISCIPLINE_LABELS: Record<string, string> = {
  strength: 'Strength',
  calisthenics: 'Calisthenics',
  cardio: 'Cardio',
  mobility: 'Mobility',
  yoga: 'Yoga',
  custom: 'Custom',
};

/**
 * Reference equipment. Ids are stable and stored in the database; names may be reworded.
 * Seeded by `seedReferenceData`.
 */
export const EQUIPMENT = [
  { id: 'barbell', name: 'Barbell', category: 'free_weights' },
  { id: 'dumbbells', name: 'Dumbbells', category: 'free_weights' },
  { id: 'kettlebell', name: 'Kettlebell', category: 'free_weights' },
  { id: 'ez_bar', name: 'EZ curl bar', category: 'free_weights' },
  { id: 'bench', name: 'Bench', category: 'stations' },
  { id: 'squat_rack', name: 'Squat rack', category: 'stations' },
  { id: 'pullup_bar', name: 'Pull-up bar', category: 'stations' },
  { id: 'dip_bars', name: 'Dip bars', category: 'stations' },
  { id: 'rings', name: 'Gymnastic rings', category: 'stations' },
  { id: 'cable_machine', name: 'Cable machine', category: 'machines' },
  { id: 'leg_press', name: 'Leg press machine', category: 'machines' },
  { id: 'leg_extension', name: 'Leg extension machine', category: 'machines' },
  { id: 'leg_curl', name: 'Leg curl machine', category: 'machines' },
  { id: 'bands', name: 'Resistance bands', category: 'accessories' },
  { id: 'ab_wheel', name: 'Ab wheel', category: 'accessories' },
  { id: 'jump_rope', name: 'Jump rope', category: 'accessories' },
  { id: 'box', name: 'Box or step', category: 'accessories' },
  { id: 'rowing_machine', name: 'Rowing machine', category: 'cardio' },
  { id: 'stationary_bike', name: 'Stationary bike', category: 'cardio' },
  { id: 'treadmill', name: 'Treadmill', category: 'cardio' },
] as const;
export type EquipmentId = (typeof EQUIPMENT)[number]['id'];

const equipmentNames = new Map<string, string>(EQUIPMENT.map((item) => [item.id, item.name]));
export const equipmentName = (id: string) => equipmentNames.get(id) ?? id;

export function describeEquipment(equipmentIds: readonly string[]): string {
  return equipmentIds.length === 0 ? 'Bodyweight' : equipmentIds.map(equipmentName).join(', ');
}

export function describeMuscles(muscles: readonly Muscle[]): string {
  return muscles.map((muscle) => MUSCLE_LABELS[muscle]).join(', ');
}
