import { z } from 'zod';

import {
  formatNumber,
  fromCm,
  fromKg,
  parseDecimal,
  parseWholeNumber,
  toCm,
  toKg,
} from '@/lib/units';

import type { Profile } from './types';

const AGE_RANGE = { min: 13, max: 100 };
const HEIGHT_CM_RANGE = { min: 80, max: 250 };
const WEIGHT_KG_RANGE = { min: 25, max: 350 };

/**
 * The details step as typed: every field is text and every field is optional.
 * Ranges only catch slips such as a height entered in the wrong unit.
 */
export const profileDetailsSchema = z
  .object({
    name: z.string().trim().max(40, 'Keep your name under 40 characters.'),
    age: z.string().trim(),
    height: z.string().trim(),
    weight: z.string().trim(),
    weightUnit: z.enum(['kg', 'lb']),
    lengthUnit: z.enum(['cm', 'in']),
  })
  .superRefine((values, context) => {
    if (values.age !== '') {
      const age = parseWholeNumber(values.age);
      if (age === null || age < AGE_RANGE.min || age > AGE_RANGE.max) {
        context.addIssue({
          code: 'custom',
          path: ['age'],
          message: `Enter an age from ${AGE_RANGE.min} to ${AGE_RANGE.max}, or leave it empty.`,
        });
      }
    }
    if (values.height !== '') {
      const height = parseDecimal(values.height);
      const cm = height === null ? null : toCm(height, values.lengthUnit);
      if (cm === null || cm < HEIGHT_CM_RANGE.min || cm > HEIGHT_CM_RANGE.max) {
        context.addIssue({
          code: 'custom',
          path: ['height'],
          message: `That does not look like a height in ${values.lengthUnit}. Check it, or leave it empty.`,
        });
      }
    }
    if (values.weight !== '') {
      const weight = parseDecimal(values.weight);
      const kg = weight === null ? null : toKg(weight, values.weightUnit);
      if (kg === null || kg < WEIGHT_KG_RANGE.min || kg > WEIGHT_KG_RANGE.max) {
        context.addIssue({
          code: 'custom',
          path: ['weight'],
          message: `That does not look like a weight in ${values.weightUnit}. Check it, or leave it empty.`,
        });
      }
    }
  });

export type ProfileDetailsForm = z.infer<typeof profileDetailsSchema>;

export function toDetailsForm(profile: Profile, currentYear: number): ProfileDetailsForm {
  return {
    name: profile.name,
    age: profile.birthYear === null ? '' : String(currentYear - profile.birthYear),
    height:
      profile.heightCm === null
        ? ''
        : formatNumber(fromCm(profile.heightCm, profile.lengthUnit), 1),
    weight:
      profile.weightKg === null
        ? ''
        : formatNumber(fromKg(profile.weightKg, profile.weightUnit), 1),
    weightUnit: profile.weightUnit,
    lengthUnit: profile.lengthUnit,
  };
}

/** Converts validated form text into stored, metric profile fields. */
export function fromDetailsForm(
  values: ProfileDetailsForm,
  currentYear: number,
): Pick<Profile, 'name' | 'birthYear' | 'heightCm' | 'weightKg' | 'weightUnit' | 'lengthUnit'> {
  const age = parseWholeNumber(values.age);
  const height = parseDecimal(values.height);
  const weight = parseDecimal(values.weight);
  return {
    name: values.name.trim(),
    birthYear: age === null ? null : currentYear - age,
    heightCm: height === null ? null : toCm(height, values.lengthUnit),
    weightKg: weight === null ? null : toKg(weight, values.weightUnit),
    weightUnit: values.weightUnit,
    lengthUnit: values.lengthUnit,
  };
}
