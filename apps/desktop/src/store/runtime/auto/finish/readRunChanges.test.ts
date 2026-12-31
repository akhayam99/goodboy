// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import type { FolderReadResult } from '../../../../features/file-versions/fileVersions';
import type { FolderTurnOfRun } from '../../../slices/file-versions/readFolderTurnOfRun';
import type { GetFn } from '../../../slice-types';
import { aFolderChange, aFolderTurn } from '../testing/folderTurns';
import { HARBORLINE_PLACE } from '../testing/fakePorts';
import { readRunChanges } from './readRunChanges';

type ReadParams = Readonly<{
  turns: Readonly<Record<string, FolderTurnOfRun>>;
  texts?: Readonly<Record<string, string>>;
}>;

const read = ({ turns, texts = {} }: ReadParams) => {
  const readFolderVersion = vi.fn(
    async ({
      runId,
      relativePath,
      side,
    }: Readonly<{
      runId: string;
      relativePath: string;
      side: string;
    }>): Promise<FolderReadResult> => {
      const text = texts[`${runId}:${relativePath}:${side}`];
      return text === undefined
        ? { kind: 'binary', text: null, sizeBytes: 4 }
        : { kind: 'text', text, sizeBytes: text.length };
    },
  );
  const state: ReturnType<GetFn> = Object.assign(Object.create(null), {
    projects: [],
    readFolderVersion,
    readFolderTurnOfRun: async ({ runId }: Readonly<{ runId: string }>) => {
      const turn = turns[runId];
      if (turn === undefined) {
        throw new Error('no such run');
      }
      return turn;
    },
  });
  return readRunChanges({
    get: () => state,
    sessionId: AUTO_SEED_SESSION,
    placeId: HARBORLINE_PLACE.id,
    runIds: Object.keys(turns),
  });
};

describe('the files a run changed in a folder', () => {
  it('counts the lines of each file and hands on the change of a dependency file', async () => {
    const changes = await read({
      turns: {
        'run-1': {
          kind: 'saved',
          turn: aFolderTurn({
            runId: 'run-1',
            changes: [
              aFolderChange({ path: 'package.json', beforeHash: 'a', afterHash: 'b' }),
              aFolderChange({
                path: 'index.html',
                change: 'added',
                beforeHash: null,
                afterHash: 'c',
              }),
            ],
          }),
        },
      },
      texts: {
        'run-1:package.json:before': '{\n}\n',
        'run-1:package.json:after': '{\n  "zod": "3.0.0"\n}\n',
        'run-1:index.html:after': '<main>\n</main>\n',
      },
    });

    expect(changes).toMatchObject({
      kind: 'saved',
      files: [
        { path: 'index.html', change: 'added', added: 2, removed: 0 },
        { path: 'package.json', change: 'modified', added: 1, removed: 0 },
      ],
      patch: expect.stringContaining('+  "zod": "3.0.0"'),
    });
    expect(changes).toMatchObject({ patch: expect.not.stringContaining('<main>') });
  });

  it('a file that is no text is listed with no count', async () => {
    const changes = await read({
      turns: {
        'run-1': {
          kind: 'saved',
          turn: aFolderTurn({
            runId: 'run-1',
            changes: [aFolderChange({ path: 'photo.png', beforeHash: 'a', afterHash: 'b' })],
          }),
        },
      },
    });

    expect(changes).toEqual({
      kind: 'saved',
      files: [{ path: 'photo.png', change: 'modified', runId: 'run-1' }],
      patch: null,
    });
  });

  it('a run that changed nothing is an empty list, and one that was not saved is not', async () => {
    expect(await read({ turns: { 'run-1': { kind: 'unchanged' } } })).toMatchObject({
      kind: 'unsaved',
    });
    expect(await read({ turns: { 'run-1': { kind: 'unsaved' } } })).toEqual({ kind: 'unsaved' });
  });
});
