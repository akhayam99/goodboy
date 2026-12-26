// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { IsoDateTime, SessionExternalTask, SessionId } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import { closingIssueReferences } from './closingIssueReferences';
import { appendClosingReferences } from './appendClosingReferences';

const PROJECT_ID = aProject({ name: 'ledger-core' }).id;
const NOW = '2026-08-04T00:00:00.000Z' as IsoDateTime;

const task = (overrides: Partial<SessionExternalTask>): SessionExternalTask => ({
  sessionId: 'sess-1' as SessionId,
  projectId: PROJECT_ID,
  provider: 'github',
  externalId: '41',
  identifier: '#41',
  url: 'https://github.com/acme/web/issues/41',
  title: 'Broken card',
  createdAt: NOW,
  ...overrides,
});

describe('closingIssueReferences', () => {
  it('references a github issue linked on the current branch', () => {
    const refs = closingIssueReferences({
      tasks: [task({ branch: 'ak/cards' })],
      projectId: PROJECT_ID,
      branch: 'ak/cards',
      body: '',
    });
    expect(refs.map((ref) => ref.line)).toEqual(['Closes #41']);
  });

  it('leaves out an older link that names no project, on every pull request', () => {
    const { projectId: _projectId, ...older } = task({ branch: 'ak/cards' });

    expect(
      closingIssueReferences({
        tasks: [older],
        projectId: PROJECT_ID,
        branch: 'ak/cards',
        body: '',
      }),
    ).toEqual([]);
  });

  it('skips a github issue linked on another branch', () => {
    const refs = closingIssueReferences({
      tasks: [task({ branch: 'ak/other' })],
      projectId: PROJECT_ID,
      branch: 'ak/cards',
      body: '',
    });
    expect(refs).toEqual([]);
  });

  it('never closes an issue the link says it is only part of', () => {
    const refs = closingIssueReferences({
      tasks: [task({ branch: 'ak/cards', relation: 'part-of' })],
      projectId: PROJECT_ID,
      branch: 'ak/cards',
      body: '',
    });
    expect(refs).toEqual([]);
  });

  it('never writes a non-github issue as a closing reference', () => {
    const refs = closingIssueReferences({
      tasks: [
        task({
          provider: 'linear',
          externalId: 'GRO-12',
          identifier: 'GRO-12',
          branch: 'ak/cards',
        }),
        task({ provider: 'sentry', externalId: '99', identifier: 'SENTRY-99', branch: 'ak/cards' }),
        task({ provider: 'gitlab', externalId: '7', identifier: '!7', branch: 'ak/cards' }),
      ],
      projectId: PROJECT_ID,
      branch: 'ak/cards',
      body: '',
    });
    expect(refs).toEqual([]);
  });

  it('sorts and dedupes several linked issues, and keeps the ones without a branch', () => {
    const refs = closingIssueReferences({
      tasks: [
        task({ externalId: '52', identifier: '#52', branch: 'ak/cards' }),
        task({ externalId: '41', identifier: '#41' }),
        task({ externalId: '41', identifier: '#41', branch: 'ak/cards' }),
      ],
      projectId: PROJECT_ID,
      branch: 'ak/cards',
      body: '',
    });
    expect(refs.map((ref) => ref.line)).toEqual(['Closes #41', 'Closes #52']);
  });

  it('does not repeat a reference the body already closes', () => {
    const refs = closingIssueReferences({
      tasks: [task({ branch: 'ak/cards' }), task({ externalId: '52', identifier: '#52' })],
      projectId: PROJECT_ID,
      branch: 'ak/cards',
      body: 'Fixes #41 in the card renderer.',
    });
    expect(refs.map((ref) => ref.line)).toEqual(['Closes #52']);
  });
});

describe('appendClosingReferences', () => {
  it('appends the reference block after the body', () => {
    const references = closingIssueReferences({
      tasks: [task({ branch: 'ak/cards' })],
      projectId: PROJECT_ID,
      branch: 'ak/cards',
      body: 'Documents the change.',
    });
    expect(appendClosingReferences({ body: 'Documents the change.', references })).toBe(
      'Documents the change.\n\nCloses #41',
    );
  });

  it('leaves the body untouched when nothing is referenced', () => {
    expect(appendClosingReferences({ body: 'Documents the change.', references: [] })).toBe(
      'Documents the change.',
    );
  });
});
