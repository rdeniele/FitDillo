import type { Migration } from '../migrate';

export const workoutMuscles: Migration = {
  version: 4,
  name: 'workout_muscles',
  sql: `CREATE TABLE workout_muscles (
  workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
  muscle TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('primary','secondary')),
  PRIMARY KEY(workout_exercise_id,muscle)
 ) WITHOUT ROWID;
 INSERT INTO workout_muscles(workout_exercise_id,muscle,role)
 SELECT we.id, em.muscle, em.role FROM workout_exercises we
 JOIN workouts w ON w.id=we.workout_id
 JOIN exercise_muscles em ON em.exercise_id=we.exercise_id
 WHERE w.status='completed';`,
};
