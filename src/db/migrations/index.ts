import {statsCheckins} from './010_stats_checkins';
import type { Migration } from '../migrate';
import { trainingFoundation } from './001_training_foundation';
import { availableWeights } from './002_available_weights';
import { workoutMuscles } from './004_workout_muscles';
import { workoutPlans } from './005_workout_plans';
import { foodLibrary } from './007_food';
import { schedules } from './008_schedule';
import { checkins } from './009_checkins';

/**
 * Append-only. Never edit a migration that has shipped; add a new one instead.
 * Versions must be consecutive starting at 1.
 */
export const migrations: readonly Migration[] = [
  trainingFoundation,
  availableWeights,
  {
    version: 3,
    name: 'exercise_media',
    sql: `ALTER TABLE exercises ADD COLUMN icon_id TEXT;
       ALTER TABLE exercises ADD COLUMN video_url TEXT;`,
  },
  workoutMuscles,
  workoutPlans,
  {
    version: 6,
    name: 'food_log',
    sql: `CREATE TABLE food_log(
    id TEXT PRIMARY KEY NOT NULL, day TEXT NOT NULL, snapshot TEXT NOT NULL
  );
  CREATE INDEX food_day ON food_log(day);`,
  },
  foodLibrary,
  schedules,
  checkins,statsCheckins,
];
