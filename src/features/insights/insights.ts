import type { SqlExecutor } from '@/db/types';
import { listExercises } from '@/features/exercises/exerciseRepo';
import type { Exercise, Muscle } from '@/features/exercises/types';
import { readMuscleLog, type MuscleLog } from '@/features/workout/muscleActivity';

type PlanRow = { id: string; name: string; exerciseId: string; gym: string | null };
type Movement = Pick<
  Exercise,
  'id' | 'equipmentIds' | 'primaryMuscles' | 'isFavorite' | 'archivedAt'
>;

export async function readInsights(db: SqlExecutor, now: number) {
  const plans =
    await db.all<PlanRow>(`SELECT r.id,r.name,r.environment_id AS gym,re.exercise_id AS exerciseId
 FROM routines r JOIN routine_exercises re ON re.routine_id=r.id ORDER BY r.position,re.position`);
  return {
    now,
    plans,
    log: await readMuscleLog(db, now),
    catalog: await listExercises(db),
  };
}

export function suggest<T extends Movement>(
  catalog: T[],
  plans: PlanRow[],
  log: MuscleLog[],
  gym: { id: string; equipmentIds: string[] } | null,
  focus: Muscle | Muscle[] | null,
  now = Date.now(),
) {
  const recent = new Set(
    log.filter((row) => row.endedAt > now - 86400000).map((row) => row.muscle),
  );
  const direct = (muscle: Muscle) =>
    log.reduce((n, row) => (row.muscle === muscle ? n + row.direct : n), 0);
  const available = catalog.filter(
    (e) => e.archivedAt === null && e.equipmentIds.every((id) => gym?.equipmentIds.includes(id)),
  );
  const ids = new Set(available.map((e) => e.id));
  const ranked = available
    .flatMap((e) =>
      e.primaryMuscles
        .filter(
          (m) =>
            !focus || (Array.isArray(focus) ? !focus.length || focus.includes(m) : m === focus),
        )
        .map((m) => ({
          exercise: e,
          muscle: m,
          count: direct(m),
          recent: e.primaryMuscles.some((x) => recent.has(x)),
        })),
    )
    .sort(
      (a, b) =>
        Number(a.recent) - Number(b.recent) ||
        a.count - b.count ||
        Number(b.exercise.isFavorite) - Number(a.exercise.isFavorite),
    );
  const unique = new Map<string, (typeof ranked)[number]>();
  for (const item of ranked) if (!unique.has(item.exercise.id)) unique.set(item.exercise.id, item);
  const candidates = plans.filter(
    (p) =>
      (!p.gym || p.gym === gym?.id) &&
      plans.every((row) => row.id !== p.id || ids.has(row.exerciseId)),
  );
  const match = ranked.find((item) => candidates.some((p) => p.exerciseId === item.exercise.id));
  const routine = candidates.find((p) => p.exerciseId === match?.exercise.id);
  return { items: [...unique.values()].slice(0, 4), routine, match };
}
