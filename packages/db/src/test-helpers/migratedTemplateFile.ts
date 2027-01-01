import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const TEST_RUN_FOLDER = 'GOODBOY_TEST_RUN_FOLDER';

type PathParams = {
  readonly version: number;
};

const templatePathOf = ({ version }: PathParams): string | null => {
  const folder = process.env[TEST_RUN_FOLDER];
  return folder === undefined || !existsSync(folder)
    ? null
    : join(folder, `migrated-${version}.db`);
};

type SharedParams = {
  readonly version: number;
  readonly build: () => Promise<Buffer>;
};

export const sharedMigratedTemplate = async ({ version, build }: SharedParams): Promise<Buffer> => {
  const path = templatePathOf({ version });
  if (path === null) {
    return build();
  }
  if (existsSync(path)) {
    return readFileSync(path);
  }
  const template = await build();
  const draft = `${path}.${randomUUID()}`;
  writeFileSync(draft, template);
  renameSync(draft, path);
  return template;
};
