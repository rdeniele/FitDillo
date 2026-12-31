import { openEmptyDatabase, openTestDatabase } from '../../tests/support/nodeConnection';
import { DatabaseTooNewError, getSchemaVersion, migrate, type Migration } from './migrate';
import { migrations } from './migrations';

describe('migrate', () => {
  it('applies every migration to an empty database and records the version', async () => {
    const db = await openEmptyDatabase();
    const applied = await migrate(db, migrations);

    expect(applied).toEqual(migrations.map((migration) => migration.version));
    expect(await getSchemaVersion(db)).toBe(migrations.length);
    await db.close();
  });

  it('does nothing when the database is already current', async () => {
    const db = await openTestDatabase();
    expect(await migrate(db, migrations)).toEqual([]);
    await db.close();
  });

  it('rolls back a failing migration and keeps the previous version', async () => {
    const db = await openTestDatabase();
    const broken: Migration = {
      version: migrations.length + 1,
      name: 'broken',
      sql: 'CREATE TABLE half_done (id TEXT); INSERT INTO missing_table VALUES (1);',
    };

    await expect(migrate(db, [...migrations, broken])).rejects.toThrow();

    expect(await getSchemaVersion(db)).toBe(migrations.length);
    const leftover = await db.first(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'half_done'",
    );
    expect(leftover).toBeNull();
    await db.close();
  });

  it('refuses to open a database written by a newer app version', async () => {
    const db = await openTestDatabase();
    await db.exec(`PRAGMA user_version = ${migrations.length + 5}`);
    await expect(migrate(db, migrations)).rejects.toBeInstanceOf(DatabaseTooNewError);
    await db.close();
  });

  it('rejects migration lists with gaps', async () => {
    const db = await openEmptyDatabase();
    await expect(migrate(db, [{ version: 2, name: 'gap', sql: '' }])).rejects.toThrow(
      'must have version 1',
    );
    await db.close();
  });
});

describe('schema', () => {
  it('enforces foreign keys', async () => {
    const db = await openTestDatabase();
    await expect(
      db.run(
        `INSERT INTO workout_exercises (id, workout_id, exercise_id, exercise_name, tracking_type, position)
         VALUES ('we1', 'missing', 'missing', 'Squat', 'weight_reps', 0)`,
      ),
    ).rejects.toThrow(/FOREIGN KEY/i);
    await db.close();
  });

  it('allows only one active workout at a time', async () => {
    const db = await openTestDatabase();
    const insert = (id: string) =>
      db.run(
        `INSERT INTO workouts (id, name, status, started_at, created_at, updated_at)
         VALUES (?, 'Session', 'active', 1, 1, 1)`,
        [id],
      );
    await insert('w1');
    await expect(insert('w2')).rejects.toThrow(/UNIQUE/i);
    await db.close();
  });

  it('has no foreign key violations or integrity problems after migrating', async () => {
    const db = await openTestDatabase();
    expect(await db.all('PRAGMA foreign_key_check')).toEqual([]);
    expect(await db.first<{ integrity_check: string }>('PRAGMA integrity_check')).toEqual({
      integrity_check: 'ok',
    });
    await db.close();
  });
});
