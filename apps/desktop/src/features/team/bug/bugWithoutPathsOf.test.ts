import { describe, expect, it } from 'vitest';
import { nextProjectId, nextWorkspaceId } from '@goodboy/types/testing';
import { buildStoryProject } from '../../../store/storyHarness';
import { bugWithoutPathsOf } from './bugWithoutPathsOf';

const HOME = ['', 'home', 'ada'].join('/');
const ROOT = `${HOME}/ledger`;

const projectOf = (name: string, rootPath: string) =>
  buildStoryProject({ id: nextProjectId(), workspaceId: nextWorkspaceId(), name, rootPath });

const PROJECTS = [projectOf('ledger-core', ROOT), projectOf('payments-api', `${ROOT}/api`)];

const plainOf = (cause: string) =>
  bugWithoutPathsOf({
    finding: { cause, sure: 'sure', places: [], proof: null, unknown: null, lookedAt: null },
    projects: PROJECTS,
  }).cause;

describe('a finding without the folders of this computer', () => {
  it.each([
    [`See ${ROOT}/src/refund.ts:12.`, 'See ledger-core/src/refund.ts:12.'],
    [`I read ${ROOT}.`, 'I read ledger-core.'],
    [`See ${ROOT}/api/pay.ts`, 'See payments-api/pay.ts'],
  ])('names the project in "%s"', (cause, plain) => {
    expect(plainOf(cause)).toBe(plain);
  });

  it('leaves a folder of the repository that is called like the home', () => {
    expect(plainOf(`See .${HOME}/x.txt`)).toBe(`See .${HOME}/x.txt`);
  });

  it.each([[`${ROOT}-old/keys.txt`], [`${ROOT}.bak/keys.txt`], [HOME]])(
    'takes out %s, which is no project',
    (path) => {
      expect(plainOf(`I read ${path} too`)).toBe('I read (a path left out) too');
    },
  );
});
