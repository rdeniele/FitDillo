import type { Migration } from '../migrate';

/**
 * Training foundation: preferences, environments, exercises, routines, workouts, records.
 * Conventions: text ids, epoch-millisecond timestamps, metric canonical units
 * (kg, metres, seconds). See docs/DATABASE.md.
 */
export const trainingFoundation: Migration = {
  version: 1,
  name: 'training_foundation',
  sql: `
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE equipment (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  position INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE environments (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  kind TEXT NOT NULL CHECK (kind IN ('home', 'commercial', 'outdoor', 'bodyweight', 'other')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  archived_at INTEGER
);

CREATE TABLE environment_equipment (
  environment_id TEXT NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
  equipment_id TEXT NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  PRIMARY KEY (environment_id, equipment_id)
) WITHOUT ROWID;

CREATE TABLE profile (
  id TEXT PRIMARY KEY NOT NULL CHECK (id = 'me'),
  name TEXT NOT NULL DEFAULT '',
  birth_year INTEGER CHECK (birth_year IS NULL OR birth_year BETWEEN 1900 AND 2100),
  height_cm REAL CHECK (height_cm IS NULL OR height_cm > 0),
  weight_kg REAL CHECK (weight_kg IS NULL OR weight_kg > 0),
  weight_unit TEXT NOT NULL DEFAULT 'kg' CHECK (weight_unit IN ('kg', 'lb')),
  length_unit TEXT NOT NULL DEFAULT 'cm' CHECK (length_unit IN ('cm', 'in')),
  distance_unit TEXT NOT NULL DEFAULT 'km' CHECK (distance_unit IN ('km', 'mi')),
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
  active_environment_id TEXT REFERENCES environments(id) ON DELETE SET NULL,
  onboarded_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE profile_goals (
  goal TEXT PRIMARY KEY NOT NULL,
  position INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE exercises (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  tracking_type TEXT NOT NULL CHECK (tracking_type IN (
    'weight_reps', 'reps_only', 'weighted_bodyweight', 'assisted_bodyweight',
    'duration', 'distance_duration')),
  discipline TEXT NOT NULL,
  movement_pattern TEXT,
  difficulty TEXT CHECK (difficulty IS NULL OR difficulty IN ('beginner', 'intermediate', 'advanced')),
  instructions TEXT NOT NULL DEFAULT '',
  common_mistakes TEXT NOT NULL DEFAULT '',
  safety_notes TEXT NOT NULL DEFAULT '',
  is_custom INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1)),
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
  is_reviewed INTEGER NOT NULL DEFAULT 0 CHECK (is_reviewed IN (0, 1)),
  source TEXT NOT NULL,
  license TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  archived_at INTEGER
);
CREATE INDEX idx_exercises_listing ON exercises(archived_at, name);

CREATE TABLE exercise_aliases (
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  alias TEXT NOT NULL,
  PRIMARY KEY (exercise_id, alias)
) WITHOUT ROWID;

CREATE TABLE exercise_muscles (
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  muscle TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('primary', 'secondary')),
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (exercise_id, muscle)
) WITHOUT ROWID;
CREATE INDEX idx_exercise_muscles_muscle ON exercise_muscles(muscle);

CREATE TABLE exercise_equipment (
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  equipment_id TEXT NOT NULL REFERENCES equipment(id) ON DELETE RESTRICT,
  PRIMARY KEY (exercise_id, equipment_id)
) WITHOUT ROWID;

CREATE TABLE routines (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  notes TEXT NOT NULL DEFAULT '',
  environment_id TEXT REFERENCES environments(id) ON DELETE SET NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE routine_exercises (
  id TEXT PRIMARY KEY NOT NULL,
  routine_id TEXT NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL,
  superset_group INTEGER,
  rest_seconds INTEGER CHECK (rest_seconds IS NULL OR rest_seconds >= 0),
  notes TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_routine_exercises_routine ON routine_exercises(routine_id, position);
CREATE INDEX idx_routine_exercises_exercise ON routine_exercises(exercise_id);

CREATE TABLE routine_sets (
  id TEXT PRIMARY KEY NOT NULL,
  routine_exercise_id TEXT NOT NULL REFERENCES routine_exercises(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  set_type TEXT NOT NULL DEFAULT 'normal' CHECK (set_type IN ('normal', 'warmup', 'drop', 'failure')),
  reps_min INTEGER CHECK (reps_min IS NULL OR reps_min > 0),
  reps_max INTEGER CHECK (reps_max IS NULL OR reps_max > 0),
  weight_kg REAL CHECK (weight_kg IS NULL OR weight_kg >= 0),
  duration_s INTEGER CHECK (duration_s IS NULL OR duration_s > 0),
  distance_m REAL CHECK (distance_m IS NULL OR distance_m > 0),
  rpe REAL CHECK (rpe IS NULL OR rpe BETWEEN 1 AND 10),
  rir INTEGER CHECK (rir IS NULL OR rir BETWEEN 0 AND 10),
  CHECK (reps_min IS NULL OR reps_max IS NULL OR reps_min <= reps_max)
);
CREATE INDEX idx_routine_sets_parent ON routine_sets(routine_exercise_id, position);

CREATE TABLE workouts (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  routine_id TEXT REFERENCES routines(id) ON DELETE SET NULL,
  environment_id TEXT REFERENCES environments(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'completed')),
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  paused_at INTEGER,
  paused_ms INTEGER NOT NULL DEFAULT 0 CHECK (paused_ms >= 0),
  rest_ends_at INTEGER,
  rest_total_s INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK ((status = 'completed') = (ended_at IS NOT NULL))
);
-- At most one workout can be in progress; this is what crash recovery restores.
CREATE UNIQUE INDEX idx_workouts_single_active ON workouts(status) WHERE status = 'active';
CREATE INDEX idx_workouts_history ON workouts(ended_at DESC) WHERE status = 'completed';

CREATE TABLE workout_exercises (
  id TEXT PRIMARY KEY NOT NULL,
  workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  -- Snapshots: history keeps reading as it was logged even if the exercise is edited later.
  exercise_name TEXT NOT NULL,
  tracking_type TEXT NOT NULL,
  position INTEGER NOT NULL,
  superset_group INTEGER,
  rest_seconds INTEGER CHECK (rest_seconds IS NULL OR rest_seconds >= 0),
  notes TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_workout_exercises_workout ON workout_exercises(workout_id, position);
CREATE INDEX idx_workout_exercises_exercise ON workout_exercises(exercise_id);

CREATE TABLE workout_sets (
  id TEXT PRIMARY KEY NOT NULL,
  workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  set_type TEXT NOT NULL DEFAULT 'normal' CHECK (set_type IN ('normal', 'warmup', 'drop', 'failure')),
  weight_kg REAL CHECK (weight_kg IS NULL OR weight_kg >= 0),
  reps INTEGER CHECK (reps IS NULL OR reps >= 0),
  duration_s INTEGER CHECK (duration_s IS NULL OR duration_s >= 0),
  distance_m REAL CHECK (distance_m IS NULL OR distance_m >= 0),
  rpe REAL CHECK (rpe IS NULL OR rpe BETWEEN 1 AND 10),
  -- Snapshot of the routine target when the workout started. Guidance only.
  target_reps_min INTEGER,
  target_reps_max INTEGER,
  target_weight_kg REAL,
  completed_at INTEGER
);
CREATE INDEX idx_workout_sets_parent ON workout_sets(workout_exercise_id, position);

CREATE TABLE personal_records (
  id TEXT PRIMARY KEY NOT NULL,
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  workout_set_id TEXT NOT NULL REFERENCES workout_sets(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN (
    'max_weight', 'est_1rm', 'max_set_volume', 'max_reps', 'max_duration', 'max_distance')),
  value REAL NOT NULL CHECK (value > 0),
  -- NULL when this is the first logged value (a baseline, not an improvement).
  previous_value REAL,
  achieved_at INTEGER NOT NULL
);
CREATE INDEX idx_personal_records_lookup ON personal_records(exercise_id, kind, value);
CREATE INDEX idx_personal_records_set ON personal_records(workout_set_id);
`,
};
