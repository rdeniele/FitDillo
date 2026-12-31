import type { ThemePreference } from '@/design/theme';
import type { DistanceUnit, LengthUnit, WeightUnit } from '@/lib/units';

export const GOALS = [
  { id: 'gain', label: 'Weight gain' },
  { id: 'lean', label: 'Lean physique' },
  { id: 'lean_muscle', label: 'Lean muscular' },
  { id: 'aesthetic', label: 'Aesthetic physique' },
  { id: 'v_taper', label: 'V-taper' },
  { id: 'bodybuilding', label: 'Bodybuilding' },
  { id: 'bulk', label: 'Bulking' },
  { id: 'powerlifting', label: 'Powerlifting' },
  { id: 'performance', label: 'Athletic performance' },
  { id: 'mobility', label: 'Mobility' },
  { id: 'muscle', label: 'Build muscle' },
  { id: 'strength', label: 'Gain strength' },
  { id: 'fat_loss', label: 'Lose fat' },
  { id: 'recomposition', label: 'Body recomposition' },
  { id: 'endurance', label: 'Improve endurance' },
  { id: 'maintenance', label: 'Maintain' },
  { id: 'general_fitness', label: 'General health' },
] as const;
export type GoalId = (typeof GOALS)[number]['id'];

const goalLabels = new Map<string, string>(GOALS.map((goal) => [goal.id, goal.label]));
export const goalLabel = (id: string) => goalLabels.get(id) ?? id;

export interface Profile {
  name: string;
  /** Stored instead of age so it stays correct as years pass. */
  birthYear: number | null;
  heightCm: number | null;
  weightKg: number | null;
  weightUnit: WeightUnit;
  lengthUnit: LengthUnit;
  distanceUnit: DistanceUnit;
  theme: ThemePreference;
  goals: GoalId[];
  activeEnvironmentId: string | null;
  /** Null until setup has been completed or explicitly skipped. */
  onboardedAt: number | null;
}

export const DEFAULT_PROFILE: Profile = {
  name: '',
  birthYear: null,
  heightCm: null,
  weightKg: null,
  weightUnit: 'kg',
  lengthUnit: 'cm',
  distanceUnit: 'km',
  theme: 'system',
  goals: [],
  activeEnvironmentId: null,
  onboardedAt: null,
};
