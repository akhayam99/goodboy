import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';
import { TEST_RUN_FOLDER } from './migratedTemplateFile';

let created: string | null = null;

type SetupParams = {
  readonly config: Pick<TestProject['config'], 'watch'>;
};

export const setup = ({ config }: SetupParams): void => {
  if (config.watch) {
    return;
  }
  created = mkdtempSync(join(tmpdir(), 'goodboy-test-run-'));
  process.env[TEST_RUN_FOLDER] = created;
};

export const teardown = (): void => {
  if (created === null) {
    return;
  }
  rmSync(created, { recursive: true, force: true });
  delete process.env[TEST_RUN_FOLDER];
  created = null;
};
