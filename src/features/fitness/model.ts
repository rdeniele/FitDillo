import { z } from 'zod';
export const profileKey = 'fitness.preferences.v1';
export const planKey = 'fitness.plan.v1';
export const builds = [
  'Slim',
  'Underweight',
  'Average',
  'Soft and slender',
  'Athletic',
  'Muscular',
  'Overweight',
  'Higher body fat',
] as const;
export const activities = [
  'Sedentary',
  'Lightly active',
  'Moderately active',
  'Very active',
  'Extremely active',
] as const;
export const levels = ['Beginner', 'Intermediate', 'Advanced'] as const;
export const budgets = ['Very low', 'Low', 'Moderate', 'High', 'Unrestricted'] as const;
export const diets = [
  'No preference',
  'Vegetarian',
  'Vegan',
  'Pescatarian',
  'Halal',
  'Gluten-free',
  'Dairy-free',
] as const;
export const preferences = z.object({
  sex: z.enum(['Female', 'Male']).optional(),
  build: z.enum(builds).optional(),
  activity: z.enum(activities).optional(),
  experience: z.enum(levels).optional(),
  days: z.number().int().min(0).max(7).optional(),
  minutes: z.number().int().min(10).max(120).optional(),
  budget: z.enum(budgets).optional(),
  diet: z.enum(diets).optional(),
  allergies: z.string().max(300).optional(),
  avoid: z.string().max(300).optional(),
  favorites: z.string().max(300).optional(),
  dismissed: z.boolean().optional(),
  skipNutrition: z.boolean().optional(),
});
export type Preferences = z.infer<typeof preferences>;
export const config = z.object({
  variant: z.number().int().min(0).max(9999),
  days: z.number().int().min(0).max(7),
  minutes: z.number().int().min(10).max(120),
  effort: z.enum(['Easy', 'Standard']),
  energy: z.enum(['Maintain', 'Follow goals']),
});
export type Config = z.infer<typeof config>;
export const decision = z.object({
  status: z.enum(['accepted', 'dismissed']),
  signature: z.string(),
  config,
});
export function read<T>(schema: z.ZodType<T>, raw?: string): T | undefined {
  if (!raw) return;
  try {
    return schema.safeParse(JSON.parse(raw)).data;
  } catch {
    return;
  }
}
export function defaults(p: Preferences): Config {
  return {
    days: p.days ?? 3,
    minutes: p.minutes ?? 30,
    variant: 0,
    effort: 'Standard',
    energy: 'Follow goals',
  };
}
