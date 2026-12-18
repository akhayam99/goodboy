// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { brandId, type ArtifactId, type SessionId } from '@goodboy/types';
import { openPaneOf } from '../../../features/session/panes/openPaneOf';
import { DRAWER_KINDS } from './drawerKinds';
import type { OpenDrawer } from './state';

const SESSION_ID = brandId<SessionId>({ value: 'session-1' });

const writtenKinds = (): ReadonlyArray<string> => {
  const source = readFileSync(join(__dirname, 'state.ts'), 'utf8');
  const start = source.indexOf('export type DrawerContent =');
  const end = source.indexOf('export type', start + 1);
  const union = source.slice(start, end);
  return [...union.matchAll(/readonly kind: '([^']+)'/g)].map((match) => match[1] ?? '');
};

const paneOf = (drawer: OpenDrawer) =>
  openPaneOf({ state: { drawer, currentSessionId: SESSION_ID }, sessionId: SESSION_ID });

describe('the drawer kind table', () => {
  it('has one row for every drawer kind written in state.ts, and no other', () => {
    expect(Object.keys(DRAWER_KINDS).sort()).toEqual([...writtenKinds()].sort());
  });

  it('gives every tool a pane and no other surface one, the Ask and the pull request opening from elsewhere', () => {
    for (const [kind, row] of Object.entries(DRAWER_KINDS)) {
      const isPaneTool =
        row.surface === 'tool' &&
        kind !== 'scriptRun' &&
        kind !== 'ask' &&
        kind !== 'assistant' &&
        kind !== 'pull-request';
      expect(row.pane !== null, kind).toBe(isPaneTool);
    }
  });

  it('keeps the Ask taller than every other row', () => {
    expect(DRAWER_KINDS.ask.rowMin).toBe(260);
    expect(DRAWER_KINDS.ask.place).toBe('row');
  });

  it('lays only forms and wide readers in the reader tier', () => {
    const wide = Object.entries(DRAWER_KINDS)
      .filter(([, row]) => row.sizing === 'reader')
      .map(([kind]) => kind)
      .sort();
    expect(wide).toEqual(
      ['artifact-document', 'explore-file', 'file-diff', 'identifier-peek', 'new'].sort(),
    );
  });

  it('puts the Terminal and the Browser in a column and every other kind in a row', () => {
    const columns = Object.entries(DRAWER_KINDS)
      .filter(([, row]) => row.place === 'column')
      .map(([kind]) => kind)
      .sort();
    expect(columns).toEqual(['browser', 'terminal']);
  });

  it('lays the Monitor as a tool and keeps a row minimum for every kind', () => {
    expect(DRAWER_KINDS.monitoring.sizing).toBe('tool');
    expect(DRAWER_KINDS.browser.rowMin).toBe(240);
    for (const [kind, row] of Object.entries(DRAWER_KINDS)) {
      expect(row.rowMin, kind).toBeGreaterThanOrEqual(180);
    }
  });

  it('lays every tool in the one tool tier and every reading panel in a reading tier', () => {
    for (const [kind, row] of Object.entries(DRAWER_KINDS)) {
      const isTool =
        row.pane !== null || kind === 'ask' || kind === 'assistant' || kind === 'pull-request';
      expect(row.sizing === 'tool', kind).toBe(isTool);
    }
  });
});

describe('the pane a drawer lights', () => {
  it('lights the tool for a tool drawer', () => {
    expect(paneOf({ kind: 'monitoring', sessionId: SESSION_ID, payload: null })).toBe('monitoring');
  });

  it('lights nothing for the script output drawer', () => {
    expect(
      paneOf({
        kind: 'scriptRun',
        sessionId: SESSION_ID,
        payload: { scriptKey: 'test', mountId: null },
      }),
    ).toBeNull();
  });

  it('lights nothing for a reader', () => {
    expect(
      paneOf({
        kind: 'artifact',
        sessionId: SESSION_ID,
        payload: { artifactId: brandId<ArtifactId>({ value: 'artifact-1' }), tab: 'details' },
      }),
    ).toBeNull();
  });

  it('lights nothing for a drawer of another session', () => {
    expect(
      openPaneOf({
        state: {
          drawer: {
            kind: 'monitoring',
            sessionId: brandId<SessionId>({ value: 'session-2' }),
            payload: null,
          },
          currentSessionId: SESSION_ID,
        },
        sessionId: SESSION_ID,
      }),
    ).toBeNull();
  });
});
