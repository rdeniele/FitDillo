import type { Profile, GoalId } from '../profile/types';
import type { TrainingEnvironment } from '../environments/environmentRepo';
import { STARTER_EXERCISES } from '../exercises/seed/starterExercises';
import type { WorkoutSummary } from '../workout/types';
import { activities, budgets, type Preferences, type Config } from './model';

export type Inputs = {
  profile: Profile;
  p: Preferences;
  place: TrainingEnvironment | null;
  year: number;
};
export function signature({ profile, p, place, year }: Inputs) {
  const { birthYear, heightCm, weightKg, goals } = profile;
  return JSON.stringify([
    birthYear,
    heightCm,
    weightKg,
    goals,
    p.activity,
    p.experience,
    p.minutes,
    p.days,
    p.sex,
    p.budget,
    p.diet,
    p.avoid,
    p.allergies,
    p.favorites,
    p.skipNutrition,
    place?.id,
    place?.kind,
    place?.equipmentIds.slice().sort(),
    year,
  ]);
}
function has(profile: Profile, ...goals: GoalId[]) {
  return goals.some((g) => profile.goals.includes(g));
}
export function targets({ profile, p, year }: Inputs, c: Config) {
  const { heightCm: h, weightKg: w, birthYear } = profile;
  if (!birthYear || !w || !h || !p.activity || p.skipNutrition) return;
  const age = year - birthYear;
  // Adult Mifflin-St Jeor resting energy (kcal/d), with conventional activity factors.
  // Skip automated targets outside the supported range. A physique card never enters the formula.
  const bmi = w / (h / 100) ** 2;
  if (age < 19 || age > 78 || bmi < 18.5 || bmi > 40 || w < 40 || w > 160 || h < 135 || h > 215)
    return;
  const base = 10 * w + 6.25 * h - 5 * age;
  const factor = [1.2, 1.375, 1.55, 1.725, 1.9][activities.indexOf(p.activity)];
  if (!factor) return;
  const bmr = Math.round(base + (p.sex === 'Male' ? 5 : p.sex === 'Female' ? -161 : -78));
  const tdee = Math.round(bmr * factor);
  const gain = has(profile, 'gain', 'bulk'),
    loss = has(profile, 'fat_loss');
  const maintain =
    c.energy === 'Maintain' || has(profile, 'maintenance', 'recomposition') || gain === loss;
  const delta = maintain
    ? 0
    : gain && bmi < 30
      ? Math.min(200, tdee * 0.06)
      : loss && bmi >= 22
        ? -Math.min(250, tdee * 0.08)
        : 0;
  const kcal = Math.round(Math.max(bmr, tdee + delta));
  if (kcal < 1500 || kcal > 4500) return;
  const protein = Math.round(Math.min(w * (c.days > 0 ? 1.5 : 1.1), (kcal * 0.25) / 4));
  const fat = Math.round((kcal * 0.3) / 9);
  const carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
  const waterMl = Math.round(Math.max(1500, Math.min(3000, w * 30)) / 50) * 50;
  return {
    bmr,
    tdee,
    kcal,
    protein,
    carbs,
    fat,
    waterMl,
    range: p.sex ? undefined : [Math.round(base - 161), Math.round(base + 5)],
  };
}
const meals = [
  { name: 'Monggo with malunggay and rice', price: 0, kind: 'plant' },
  { name: 'Boiled kamote, mung beans and tomatoes', price: 0, kind: 'plant' },
  { name: 'Egg, rice and sautéed pechay', price: 0, kind: 'egg' },
  { name: 'Tokwa, cabbage and rice', price: 0, kind: 'plant' },
  { name: 'Banana, oats and peanut butter', price: 1, kind: 'plant' },
  { name: 'Sardines with tomatoes and rice', price: 1, kind: 'fish' },
  { name: 'Chicken tinola with sayote and rice', price: 2, kind: 'chicken' },
  { name: 'Grilled bangus, cucumber and rice', price: 2, kind: 'fish' },
  { name: 'Papaya, plain yogurt and oats', price: 3, kind: 'milk' },
  { name: 'Grilled salmon, brown rice and broccoli', price: 4, kind: 'fish' },
];
// Unstructured exclusions cannot safely establish allergen absence, including cross-contact.
export function mealIdeas(p: Preferences, variant: number) {
  if (p.allergies?.trim() || p.avoid?.trim()) return [];
  const words = (p.favorites ?? '')
    .toLowerCase()
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const price = budgets.indexOf(p.budget ?? 'Low');
  const choices = meals.filter(
    (m) =>
      m.price <= price &&
      (p.diet === 'Vegan'
        ? m.kind === 'plant'
        : p.diet === 'Vegetarian'
          ? !['fish', 'chicken'].includes(m.kind)
          : p.diet === 'Pescatarian'
            ? m.kind !== 'chicken'
            : p.diet === 'Halal'
              ? m.kind === 'plant'
              : p.diet === 'Gluten-free'
                ? !/oats|tokwa/i.test(m.name)
                : p.diet === 'Dairy-free'
                  ? m.kind !== 'milk'
                  : true),
  );
  const preferred = (s: string) => Number(words.some((w) => s.toLowerCase().includes(w)));
  return [...choices.slice(variant % choices.length), ...choices.slice(0, variant % choices.length)]
    .sort((a, b) => preferred(b.name) - preferred(a.name))
    .slice(0, 3)
    .map((m) => m.name);
}
const catalog = new Map(STARTER_EXERCISES.map((e) => [e.id, e]));
const week = [
  [],
  [0],
  [0, 3],
  [0, 2, 4],
  [0, 1, 3, 4],
  [0, 1, 2, 4, 5],
  [0, 1, 2, 3, 4, 5],
  [0, 1, 2, 3, 4, 5, 6],
];
export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function makePlan(input: Inputs, c: Config) {
  const { p, place, profile } = input;
  const gear = place?.equipmentIds ?? [];
  const novice =
    !p.experience ||
    p.experience === 'Beginner' ||
    !profile.birthYear ||
    input.year - profile.birthYear < 19;
  const light = novice || c.effort === 'Easy';
  const strength = has(profile, 'powerlifting', 'strength') && !light;
  const endurance = has(profile, 'endurance', 'performance');
  const mobility = has(profile, 'mobility');
  const split = c.days >= 4 && !light && !endurance && !mobility;
  const slots = week[c.days] ?? [];
  const focused = has(
    profile,
    'v_taper',
    'lean_muscle',
    'bodybuilding',
    'muscle',
    'aesthetic',
    'bulk',
  );
  const rest = strength ? 150 : light ? 75 : 90;
  const sets = c.minutes <= 15 ? 1 : light || c.minutes < 40 ? 2 : 3;
  const low = strength ? 5 : light ? 6 : 8,
    high = strength ? 8 : light ? 10 : 12;
  const sessions = slots.map((day, i) => {
    const recovery =
      (c.days === 1 && (endurance || mobility)) ||
      i === 6 ||
      (!split && ((i % 2 === 1 && (c.days >= 4 || endurance || mobility)) || i >= 5)) ||
      (split && i >= 4);
    const upper = split && i % 2 === 0;
    const cardio = recovery && i !== 6 && !mobility;
    const title =
      i === 6
        ? 'Rest day'
        : recovery
          ? cardio
            ? 'Easy cardio'
            : 'Mobility'
          : split
            ? upper
              ? 'Upper body'
              : 'Lower body'
            : 'Full body';
    const pick = (ids: string[]) => {
      const available = ids.filter((id) => {
        const e = catalog.get(id);
        return (
          e &&
          (!novice || e.difficulty === 'beginner') &&
          (!e.equipment || e.equipment.every((k) => gear.includes(k)))
        );
      });
      return available[c.variant % available.length];
    };
    const squat = pick(['barbell_back_squat', 'leg_press', 'goblet_squat', 'bodyweight_squat']);
    const push = pick([
      'dumbbell_bench_press',
      'incline_push_up',
      light ? 'wall_push_up' : 'push_up',
      'knee_push_up',
    ]);
    const pull = pick([
      'seated_cable_row',
      'dumbbell_row',
      'band_pull_apart',
      'barbell_row',
      'bird_dog',
    ]);
    const hinge = pick([
      'dumbbell_romanian_deadlift',
      'romanian_deadlift',
      'glute_bridge',
      'bodyweight_good_morning',
    ]);
    const core = pick(['dead_bug', 'bird_dog', 'forearm_plank']);
    const shoulders = pick(['lateral_raise', 'face_pull', 'band_pull_apart', 'wall_push_up']);
    const legs = pick(['leg_curl', 'reverse_lunge', 'standing_leg_curl', 'calf_raise']);
    const walk = pick([
      'stationary_bike',
      place?.kind === 'home' ? 'standing_march' : 'walking',
      'standing_march',
    ]);
    const mix = focused
      ? [pull, push, squat, shoulders, hinge, core]
      : i % 2
        ? [hinge, pull, push, squat, core]
        : [squat, push, pull, hinge, core];
    const order =
      i === 6
        ? []
        : recovery
          ? cardio
            ? [walk]
            : ['cat_cow', 'childs_pose', 'hip_flexor_stretch']
          : split
            ? upper
              ? [pull, push, shoulders, core, focused ? 'band_pull_apart' : undefined]
              : [squat, hinge, legs, 'calf_raise', core]
            : mix;
    const capacity = recovery
      ? 3
      : Math.max(2, Math.floor((c.minutes - 3) / (sets * (0.7 + rest / 60))));
    const list = [...new Set(order)]
      .filter((id): id is string => !!id)
      .filter((id) => catalog.get(id)?.equipment?.every((k) => gear.includes(k)) ?? true)
      .slice(0, capacity);
    const exercises = list.map((id) => {
      const e = catalog.get(id)!;
      const timed = e.tracking === 'duration' || e.tracking === 'distance_duration';
      const easy = e.discipline === 'mobility' || e.discipline === 'yoga';
      const count = cardio || easy ? 1 : sets;
      const min = timed ? null : easy ? 5 : low,
        max = timed ? null : easy ? 8 : high;
      const target = cardio
        ? Math.min(c.minutes - 3, light ? 15 : 30) + ' min at a conversational pace'
        : timed
          ? '15–25 seconds'
          : min + '–' + max + ' reps';
      return {
        id,
        name: e.name,
        trackingType: e.tracking,
        sets: count,
        min,
        max,
        target,
        rest: recovery ? 30 : rest,
      };
    });
    return { day, title, exercises };
  });
  return {
    sessions,
    meals: mealIdeas(p, c.variant),
    nutrition: targets(input, c),
    progression: light
      ? 'Start with easy sets. Leave at least three comfortable reps in reserve. Add one rep only when technique stays steady.'
      : 'Leave two or three reps in reserve. After two sessions at the top of a rep range, try the smallest available load increase up to 5% and return to the low end.',
  };
}
export type Plan = ReturnType<typeof makePlan>;
export function adjustment(
  history: WorkoutSummary[],
  weights: { day: string; weight: number | null }[],
  now: number,
) {
  const recent = history.filter((w) => w.endedAt <= now && now - w.endedAt < 28 * 86400000);
  const a = recent[0];
  const b = recent.slice(1).find((w) => w.name === a?.name);
  const logs = weights.filter(
    (w) => w.weight && Math.abs(now - Date.parse(w.day + 'T12:00:00')) < 28 * 86400000,
  );
  const first = logs[0],
    last = logs.at(-1);
  if (first?.weight && last?.weight && Math.abs(first.weight / last.weight - 1) > 0.03)
    return 'Your recent weigh-ins differ by over 3%. Check the measurements and review your profile before changing targets. Seek advice if the change was unexpected.';
  if (a && b && a.name === b.name && a.setCount < b.setCount * 0.75)
    return 'You logged fewer sets in your last repeat session. If you feel fatigued, try Easy or take another recovery day.';

  if (a && now - a.endedAt > 10 * 86400000)
    return 'Returning after a break? Choose Easy for your first week back.';
  if (a?.recordCount)
    return 'You improved a recent record. Repeat the workload with controlled form before adding more.';
}
