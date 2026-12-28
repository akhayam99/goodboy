import { describe, expect, it } from 'vitest';
import { TURN_EVENT_CUT_MARK, brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { firstOfSameAsks } from './firstOfSameAsks';
import type { OpenPermissionAsk } from './openPermissionAsksOf';

type AskParams = {
  readonly toolUseId: string;
  readonly toolName: string;
  readonly input: unknown;
};

const ask = ({ toolUseId, toolName, input }: AskParams): OpenPermissionAsk => ({
  kind: 'permission_request',
  key: toolUseId,
  toolUseId,
  toolName,
  input,
  runId: brandId<ProviderRunId>({ value: 'run-1' }),
  at: brandId<IsoDateTime>({ value: '2026-12-27T10:00:00Z' }),
});

type IdsParams = {
  readonly asks: ReadonlyArray<OpenPermissionAsk>;
};

const idsOf = ({ asks }: IdsParams): ReadonlyArray<string> =>
  firstOfSameAsks({ asks }).map((kept) => kept.toolUseId);

describe('firstOfSameAsks', () => {
  it('shows the reads of one folder as one, and another folder on its own', () => {
    const asks = ['pictures/a.png', 'pictures/b.png', 'notes/a.md'].map((path) =>
      ask({ toolUseId: path, toolName: 'Read', input: { file_path: `/work/${path}` } }),
    );

    expect(idsOf({ asks })).toEqual(['pictures/a.png', 'notes/a.md']);
  });

  it('never folds a key or a secret file into a folder', () => {
    const paths = ['a.ts', '.env', '.env.local', 'id_ed25519', 'server.pem', 'credentials.json'];
    const asks = paths
      .map((name) => `app/${name}`)
      .map((path) =>
        ask({ toolUseId: path, toolName: 'Read', input: { file_path: `/work/${path}` } }),
      );

    expect(idsOf({ asks })).toHaveLength(paths.length);
  });

  it('folds a command only with the very same command', () => {
    const asks = ['pnpm install', 'pnpm install', 'pnpm install left'].map((command, index) =>
      ask({ toolUseId: `tu-${index}`, toolName: 'Bash', input: { command } }),
    );

    expect(idsOf({ asks })).toEqual(['tu-0', 'tu-2']);
  });

  it('never folds two requests that were kept only in part', () => {
    const asks = ['tu-1', 'tu-2'].map((toolUseId) =>
      ask({ toolUseId, toolName: 'Bash', input: TURN_EVENT_CUT_MARK }),
    );

    expect(idsOf({ asks })).toEqual(['tu-1', 'tu-2']);
  });
});
