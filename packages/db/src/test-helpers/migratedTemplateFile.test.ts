import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_RUN_FOLDER, sharedMigratedTemplate } from './migratedTemplateFile';
import { setup, teardown } from './testRunFolder';

const VERSION = 7;

let folder = '';

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'goodboy-template-'));
  vi.stubEnv(TEST_RUN_FOLDER, folder);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(folder, { recursive: true, force: true });
});

type BuilderParams = {
  readonly text: string;
};

const builderOf = ({ text }: BuilderParams) => vi.fn(async () => Buffer.from(text));

describe('sharedMigratedTemplate', () => {
  it('builds the template once for every worker of a run', async () => {
    const first = builderOf({ text: 'ledger-core' });
    const second = builderOf({ text: 'never' });
    await sharedMigratedTemplate({ version: VERSION, build: first });
    const again = await sharedMigratedTemplate({ version: VERSION, build: second });
    expect(again.toString()).toBe('ledger-core');
    expect(second).not.toHaveBeenCalled();
    expect(readdirSync(folder)).toEqual(['migrated-7.db']);
  });

  it('keeps one template for each version', async () => {
    await sharedMigratedTemplate({ version: VERSION, build: builderOf({ text: 'old' }) });
    const next = await sharedMigratedTemplate({
      version: VERSION + 1,
      build: builderOf({ text: 'new' }),
    });
    expect(next.toString()).toBe('new');
  });

  it('builds its own when the run has no folder', async () => {
    vi.stubEnv(TEST_RUN_FOLDER, join(folder, 'gone'));
    const build = builderOf({ text: 'mine' });
    await sharedMigratedTemplate({ version: VERSION, build });
    await sharedMigratedTemplate({ version: VERSION, build });
    expect(build).toHaveBeenCalledTimes(2);
  });
});

describe('the folder of a test run', () => {
  it('is there for the run and gone after it', () => {
    setup({ config: { watch: false } });
    const created = process.env[TEST_RUN_FOLDER] ?? '';
    expect(created).not.toBe(folder);
    expect(existsSync(created)).toBe(true);
    teardown();
    expect(existsSync(created)).toBe(false);
  });

  it('is left out while watching, where a migration can change under the run', () => {
    setup({ config: { watch: true } });
    expect(process.env[TEST_RUN_FOLDER]).toBe(folder);
    teardown();
  });
});
