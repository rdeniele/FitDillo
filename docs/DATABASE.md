# Local database
nourishbase.db uses SQLite foreign keys and native WAL. The client serializes operations to prevent interleaved writes. Each ordered migration advances PRAGMA user_version in its transaction. A newer schema blocks opening. Never reset data on startup failure.

Migration 001 groups 17 tables.
- app_settings, profile, profile_goals hold local settings and the single profile.
- environments, equipment and environment_equipment describe available gear. Bodyweight is implicit.
- exercises, exercise_aliases, exercise_muscles and exercise_equipment share a catalog for seed and custom items.
- routines, routine_exercises and routine_sets store ordered templates.
- workouts, workout_exercises, workout_sets and personal_records preserve logged values, movement names and tracking methods.

One partial unique index permits a single active workout. Values use kg, metres and seconds before display conversion. Repeated exercise blocks share one history point. Removing an earlier record recalculates affected bests chronologically. The prototype nourish.db is separate and has no automatic importer.

Migration 002 adds available_weights. Its composite key links each positive weight in kilograms to one place and equipment pair. Editing the inventory and place is atomic. Removing equipment clears only its availability data. Saved set targets and history are independent.

Migration 003 adds nullable icon_id and video_url columns to exercises. Starter art and clips use stable IDs. Custom exercise icons refer to bundled art. Optional links open externally on tap. Existing workout snapshots are unchanged.

Migration 004 snapshots muscle roles in workout_muscles when a workout finishes. Existing completed workouts use the catalog at upgrade time because their original roles were never stored. Workout deletion cascades to these rows.

Migration 005 stores workout_plans by local YYYY-MM-DD and routine ID. Weekly planning writes four independent dates in one transaction. Routine deletion clears its plans. Completed workouts retain their snapshots. Each session matches its routine on the local day it ended. Removing a session makes its plan visible again if no other matching session remains.

For future sync, plan explicit ownership, change versions, tombstones and conflict handling before enabling writes. Keep nutrition snapshots separate from mutable food portions.
