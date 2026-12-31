import type { Database } from '../client';

type Params = {
  readonly db: Database;
  readonly prefix: string;
};

const KEPT_CONFIG = "iif(json_valid(kept.config), kept.config, '{}')";
const KEPT_TEAM = `? || json_extract(${KEPT_CONFIG}, '$.teamId') || ':'`;
const KEPT_USER = `ifnull(json_extract(${KEPT_CONFIG}, '$.userId'), '')`;

type KeptRow = { readonly key: string };

export const forgetLeftSlackSettings = async ({
  db,
  prefix,
}: Params): Promise<ReadonlyArray<string>> => {
  await db.execute(
    `DELETE FROM settings
     WHERE substr(settings.key, 1, ?) = ?
       AND NOT EXISTS (
         SELECT 1 FROM integration_bindings kept
         WHERE kept.provider = 'slack'
           AND (
             settings.key = ${KEPT_TEAM} || ${KEPT_USER}
             OR (${KEPT_USER} = '' AND instr(settings.key, ${KEPT_TEAM}) = 1)
           )
       )`,
    [prefix.length, prefix, prefix, prefix],
  );
  const kept = await db.select<KeptRow>(
    'SELECT key FROM settings WHERE substr(key, 1, ?) = ? ORDER BY key',
    [prefix.length, prefix],
  );
  return kept.map(({ key }) => key);
};
