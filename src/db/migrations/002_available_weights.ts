import type { Migration } from '../migrate';

export const availableWeights: Migration = {
  version: 2,
  name: 'available_weights',
  sql: `
    CREATE TABLE available_weights (
      environment_id TEXT NOT NULL,
      equipment_id TEXT NOT NULL,
      kg REAL NOT NULL CHECK(kg > 0),
      PRIMARY KEY(environment_id, equipment_id, kg),
      FOREIGN KEY(environment_id, equipment_id)
        REFERENCES environment_equipment(environment_id, equipment_id) ON DELETE CASCADE
    ) WITHOUT ROWID;`,
};
