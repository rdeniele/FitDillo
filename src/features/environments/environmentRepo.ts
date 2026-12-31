import { insertMany } from '@/db/database';
import type { Database, SqlExecutor } from '@/db/types';
import { newId } from '@/lib/id';

export const ENVIRONMENT_KINDS = [
  { id: 'home', label: 'Home gym' },
  { id: 'commercial', label: 'Commercial gym' },
  { id: 'outdoor', label: 'Outdoor gym' },
  { id: 'bodyweight', label: 'Bodyweight only' },
  { id: 'other', label: 'Other' },
] as const;
export type EnvironmentKind = (typeof ENVIRONMENT_KINDS)[number]['id'];

const kindLabels = new Map<string, string>(ENVIRONMENT_KINDS.map((kind) => [kind.id, kind.label]));
export const environmentKindLabel = (kind: string) => kindLabels.get(kind) ?? kind;

export interface TrainingEnvironment {
  id: string;
  name: string;
  kind: EnvironmentKind;
  /** What is available there. Bodyweight is always available and is not listed. */
  equipmentIds: string[];
  weightsKg?: Record<string, number[]>;
}

export async function listEnvironments(db: SqlExecutor): Promise<TrainingEnvironment[]> {
  const rows = await db.all<{ id: string; name: string; kind: EnvironmentKind }>(
    'SELECT id, name, kind FROM environments WHERE archived_at IS NULL ORDER BY created_at',
  );
  const equipment = await db.all<{ environment_id: string; equipment_id: string }>(
    `SELECT ee.environment_id, ee.equipment_id FROM environment_equipment ee
     JOIN equipment eq ON eq.id = ee.equipment_id ORDER BY eq.position`,
  );
  const weights = await db.all<{ environment_id: string; equipment_id: string; kg: number }>(
    'SELECT environment_id, equipment_id, kg FROM available_weights ORDER BY kg',
  );
  const byPlace = new Map<string, Record<string, number[]>>();
  for (const { environment_id, equipment_id, kg } of weights) {
    const place = byPlace.get(environment_id) ?? {};
    (place[equipment_id] ??= []).push(kg);
    byPlace.set(environment_id, place);
  }
  return rows.map((row) => ({
    ...row,
    weightsKg: byPlace.get(row.id),
    equipmentIds: equipment
      .filter((item) => item.environment_id === row.id)
      .map((item) => item.equipment_id),
  }));
}

/** Creates an environment, or updates it when `id` is given. Returns its id. */
export async function saveEnvironment(
  db: Database,
  input: Omit<TrainingEnvironment, 'id'>,
  id?: string,
): Promise<string> {
  return db.transaction((tx) => writeEnvironment(tx, input, id));
}
export async function writeEnvironment(
  tx: SqlExecutor,
  input: Omit<TrainingEnvironment, 'id'>,
  id?: string,
) {
  const environmentId = id ?? newId();
  const now = Date.now();
  // A bodyweight-only place has no equipment by definition.
  const equipmentIds = input.kind === 'bodyweight' ? [] : [...new Set(input.equipmentIds)];

  await tx.run(
    `INSERT INTO environments (id, name, kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, kind = excluded.kind, updated_at = excluded.updated_at`,
    [environmentId, input.name.trim(), input.kind, now, now],
  );
  await tx.run('DELETE FROM environment_equipment WHERE environment_id = ?', [environmentId]);
  await insertMany(
    tx,
    'environment_equipment',
    ['environment_id', 'equipment_id'],
    equipmentIds.map((equipmentId) => [environmentId, equipmentId]),
  );
  await insertMany(
    tx,
    'available_weights',
    ['environment_id', 'equipment_id', 'kg'],
    equipmentIds.flatMap((key) =>
      [...new Set(input.weightsKg?.[key] ?? [])].map((kg) => [environmentId, key, kg]),
    ),
  );
  return environmentId;
}

/**
 * Removes an environment. Routines and past workouts that used it are kept; they simply
 * lose the link (the foreign keys are ON DELETE SET NULL).
 */
export async function deleteEnvironment(db: SqlExecutor, id: string): Promise<void> {
  await db.run('DELETE FROM environments WHERE id = ?', [id]);
}
