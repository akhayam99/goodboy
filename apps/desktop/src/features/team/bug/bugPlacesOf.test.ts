vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Project } from '@goodboy/types';
import { nextProjectId, nextWorkspaceId } from '@goodboy/types/testing';
import { buildStoryProject, stubStoryInvoke } from '../../../store/storyHarness';
import type { NamedPlace } from './bugLookTypes';
import { bugPlacesOf } from './bugPlacesOf';

type Asked = NamedPlace & { readonly projectId: string };

type ReadArgs = {
  readonly places: ReadonlyArray<Asked>;
  readonly isChangeRead: boolean;
};

type AskParams = {
  readonly projects: ReadonlyArray<Project>;
  readonly places: ReadonlyArray<NamedPlace>;
  readonly opened?: ReadonlyArray<string>;
};

const workspaceId = nextWorkspaceId();
const projectOf = (name: string): Project =>
  buildStoryProject({ id: nextProjectId(), workspaceId, name, rootPath: `/repo/${name}` });
const LEDGER = projectOf('ledger-core');
const PAY = projectOf('payments-api');
const RELAY = projectOf('notify-relay');
const REFUND = { path: 'src/refund.ts', line: 12 };

let files = new Set<string>();
let branches: Record<string, string> = {};
let calls: Array<ReadArgs> = [];

const bugPlaces = ({ projects, places, opened = [] }: AskParams) =>
  bugPlacesOf({ workspaceId, projects, places, opened });
const namesOf = async (params: AskParams) =>
  (await bugPlaces(params)).places.map(({ project, path }) => `${project}/${path}`);

beforeEach(() => {
  files = new Set();
  branches = {};
  calls = [];
  stubStoryInvoke({
    code_lines_read: (args: ReadArgs) => {
      if (args.places.length > 20) {
        throw new Error('at most 20 places can be read at once');
      }
      calls.push(args);
      return args.places.map(({ projectId, path }) => ({
        isThere: files.has(`${projectId}:${path}`),
        change: null,
        branch: args.isChangeRead ? (branches[projectId] ?? null) : null,
      }));
    },
  });
});

describe('the project of a place', () => {
  it('is found among many projects', async () => {
    const projects = [...Array.from({ length: 30 }, (_, at) => projectOf(`acme-${at}`)), LEDGER];
    const places = Array.from({ length: 6 }, (_, at) => ({ path: `src/part${at}.ts`, line: 1 }));
    files = new Set(places.map(({ path }) => `${LEDGER.id}:${path}`));

    expect(await namesOf({ projects, places })).toEqual(
      places.map(({ path }) => `ledger-core/${path}`),
    );
    expect(calls.filter(({ isChangeRead }) => isChangeRead)).toHaveLength(1);
  });

  it('is the one the agent opened when the file is in two', async () => {
    files = new Set([`${LEDGER.id}:src/refund.ts`, `${PAY.id}:src/refund.ts`]);
    const asked = { projects: [LEDGER, PAY], places: [REFUND] };

    expect(await namesOf({ ...asked, opened: ['/repo/payments-api/src/refund.ts'] })).toEqual([
      'payments-api/src/refund.ts',
    ]);
    expect(await namesOf({ ...asked, opened: ['/repo/payments-api/src/other.ts'] })).toEqual([]);
    expect(await namesOf(asked)).toEqual([]);
  });

  it('is the named one, also when another has the same file', async () => {
    files = new Set([`${LEDGER.id}:src/refund.ts`, `${PAY.id}:src/refund.ts`]);
    const projects = [LEDGER, PAY];

    const places = [
      { path: 'payments-api/src/refund.ts', line: 12 },
      { path: '/repo/payments-api/src/refund.ts', line: 12 },
    ];
    expect(await namesOf({ projects, places })).toEqual(['payments-api/src/refund.ts']);
  });

  describe('with a folder that is called like another project', () => {
    const WEB = projectOf('web');
    const asked = {
      projects: [LEDGER, WEB],
      places: [{ path: 'web/src/index.ts', line: 1 }],
    };

    beforeEach(() => {
      files = new Set([`${LEDGER.id}:web/src/index.ts`, `${WEB.id}:src/index.ts`]);
    });

    it('is the one of the file the agent opened', async () => {
      const inLedger = ['/repo/ledger-core/web/src/index.ts'];
      const inWeb = ['/repo/web/src/index.ts'];

      expect(await namesOf({ ...asked, opened: inLedger })).toEqual([
        'ledger-core/web/src/index.ts',
      ]);
      expect(await namesOf({ ...asked, opened: inWeb })).toEqual(['web/src/index.ts']);
    });

    it('is the named one when no opened file decides', async () => {
      const both = ['/repo/ledger-core/web/src/index.ts', '/repo/web/src/index.ts'];

      expect(await namesOf(asked)).toEqual(['web/src/index.ts']);
      expect(await namesOf({ ...asked, opened: both })).toEqual(['web/src/index.ts']);
    });
  });

  it('is none when nobody has the file', async () => {
    expect(await namesOf({ projects: [LEDGER, PAY], places: [REFUND] })).toEqual([]);
  });
});

it('tells the branch of each project that was read, with a place or without', async () => {
  files = new Set([`${LEDGER.id}:src/refund.ts`, `${PAY.id}:src/pay.ts`]);
  branches = {
    [LEDGER.id]: 'ada/refund-parts',
    [PAY.id]: 'commit a1b2c3d',
    [RELAY.id]: 'ada/other',
  };

  const { branches: told } = await bugPlaces({
    projects: [LEDGER, PAY, RELAY],
    places: [REFUND],
    opened: ['/repo/payments-api/src/pay.ts'],
  });

  expect(told).toEqual([
    { project: 'ledger-core', branch: 'ada/refund-parts' },
    { project: 'payments-api', branch: 'commit a1b2c3d' },
  ]);
});
