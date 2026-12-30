import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DATA_FOLDER } from './dataFolder.mjs';

export const readRows = ({ query, values = [] }) => {
  const database = new DatabaseSync(join(DATA_FOLDER, 'data.db'), { readOnly: true });
  try {
    return database.prepare(query).all(...values);
  } finally {
    database.close();
  }
};
