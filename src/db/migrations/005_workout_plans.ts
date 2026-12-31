import type { Migration } from '../migrate';

export const workoutPlans: Migration = {
  version: 5,
  name: 'workout_plans',
  sql: `CREATE TABLE workout_plans (
   local_day TEXT NOT NULL CHECK (length(local_day)=10),
   routine_id TEXT NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
   PRIMARY KEY(local_day,routine_id)
 ) WITHOUT ROWID;
 CREATE INDEX idx_plans_routine ON workout_plans(routine_id);`,
};
