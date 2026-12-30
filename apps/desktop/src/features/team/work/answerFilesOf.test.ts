import { nextProjectId, nextWorkspaceId } from '@goodboy/types/testing';
import { describe, expect, it } from 'vitest';
import { buildStoryProject } from '../../../test/storyHarness/builders';
import { answerFilesOf } from './answerFilesOf';

const workspaceId = nextWorkspaceId();
const projectOf = (name: string, at = workspaceId) =>
  buildStoryProject({
    id: nextProjectId(),
    workspaceId: at,
    name,
    rootPath: `/repo/${name}`,
  });
const CORE = projectOf('ledger-core');
const RELAY = projectOf('notify-relay');

const filesOf = (text: string, projects = [CORE, RELAY]) =>
  answerFilesOf({ text, projects, workspaceId }).flatMap(({ file }) =>
    file === null ? [] : [file],
  );

describe('answerFilesOf', () => {
  it('opens a file by the name of its project, and keeps every word around it', () => {
    const text = 'It rounds twice in ledger-core/src/refund.ts:12, then ends.';
    const parts = answerFilesOf({ text, projects: [CORE, RELAY], workspaceId });

    expect(parts.map((part) => part.text).join('')).toBe(text);
    expect(filesOf(text)).toEqual([{ root: '/repo/ledger-core', path: 'src/refund.ts', line: 12 }]);
  });

  it('takes a path without a project only when there is one project', () => {
    expect(filesOf('See src/refund.ts:12.')).toEqual([]);
    expect(filesOf('See src/refund.ts:12.', [CORE])).toHaveLength(1);
  });

  it('leaves a file outside the projects of this workspace as plain text', () => {
    expect(filesOf('See /etc/hosts.ts:1.')).toEqual([]);
    const foreign = projectOf('acme', nextWorkspaceId());
    expect(filesOf('See acme/src/a.ts:1.', [foreign, CORE, RELAY])).toEqual([]);
  });
});
