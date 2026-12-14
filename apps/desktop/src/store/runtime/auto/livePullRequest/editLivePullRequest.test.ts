import { describe, expect, it } from 'vitest';
import { extractScribeText } from '@goodboy/core/context';
import { brandId, type AgentId, type PullRequestView, type SessionId } from '@goodboy/types';
import { signScribeBody } from '../../../slices/scribe/scribeSignature';
import { editLivePullRequest } from './editLivePullRequest';
import type { LiveHost, LivePort, LiveView } from './liveHostOf';

const URL = 'https://gitlab.com/harborline/ledger-core/-/merge_requests/9';
const TEXT =
  '<<pr-title>>Add the ledger export<</pr-title>>\n<<pr-body>>Exports the ledger as CSV.<</pr-body>>';

type ViewParams = {
  readonly body: string;
  readonly state?: PullRequestView['state'];
};

const viewOf = ({ body, state = 'open' }: ViewParams): LiveView => ({
  number: 9,
  url: URL,
  title: 'Old title',
  body,
  state,
  headSha: 'head-1',
});

type HarnessParams = {
  readonly view: LiveView | Error;
  readonly refreshError?: Error;
  readonly isPortMissing?: boolean;
};

const harness = ({ view, refreshError, isPortMissing = false }: HarnessParams) => {
  const calls: Array<string> = [];
  const port: LivePort = {
    read: async () => {
      calls.push('read');
      if (view instanceof Error) {
        throw view;
      }
      return view;
    },
    updateTitle: async ({ title }: { readonly title: string }) => {
      calls.push(`title:${title}`);
    },
    updateBody: async ({ body }: { readonly body: string }) => {
      calls.push('body');
      void body;
    },
  };
  const host: LiveHost = {
    refresh: async () => {
      calls.push('refresh');
      if (refreshError !== undefined) {
        throw refreshError;
      }
    },
    port: () => (isPortMissing ? null : port),
  };
  const run = (text: string) =>
    editLivePullRequest({
      host,
      params: {
        sessionId: brandId<SessionId>({ value: 'session-harborline' }),
        mountId: 'mount-ledger-core',
        agentId: brandId<AgentId>({ value: 'agent-auto-scribe' }),
        output: extractScribeText(text),
        sha: null,
        isDraft: false,
      },
    });
  return { run, calls };
};

describe('updating the text of a pull request that is already open', () => {
  it('reads the host fresh, then edits the title and the body of a scribe text through the port of the host', async () => {
    const built = harness({ view: viewOf({ body: signScribeBody({ body: 'Old body.' }) }) });

    expect(await built.run(TEXT)).toMatchObject({
      kind: 'opened',
      number: 9,
      url: URL,
      headSha: 'head-1',
      isKept: false,
    });
    expect(built.calls).toEqual(['refresh', 'read', 'title:Add the ledger export', 'body']);
  });

  it('keeps the text a person wrote and says so', async () => {
    const built = harness({ view: viewOf({ body: 'A person wrote this.' }) });

    expect(await built.run(TEXT)).toMatchObject({ kind: 'opened', isKept: true });
    expect(built.calls).toEqual(['refresh', 'read']);
  });

  it('fails, and edits nothing, when the host refresh failed', async () => {
    const built = harness({
      view: viewOf({ body: signScribeBody({ body: 'Old body.' }) }),
      refreshError: new Error('the host did not answer'),
    });

    expect(await built.run(TEXT)).toEqual({ kind: 'failed', message: 'the host did not answer' });
    expect(built.calls).toEqual(['refresh']);
  });

  it('fails when the host read failed or no host connection exists', async () => {
    const unread = harness({ view: new Error('read failed') });
    const unconnected = harness({ view: viewOf({ body: '' }), isPortMissing: true });

    expect(await unread.run(TEXT)).toMatchObject({ kind: 'failed' });
    expect(unread.calls).toEqual(['refresh', 'read']);
    expect(await unconnected.run(TEXT)).toMatchObject({ kind: 'failed' });
    expect(unconnected.calls).toEqual(['refresh']);
  });

  it('never edits a pull request the host reports merged or closed', async () => {
    const built = harness({ view: viewOf({ body: '', state: 'merged' }) });

    expect(await built.run(TEXT)).toMatchObject({ kind: 'failed' });
    expect(built.calls).toEqual(['refresh', 'read']);
  });

  it('fails with a reason when the mount is unknown', async () => {
    expect(
      await editLivePullRequest({
        host: null,
        params: {
          sessionId: brandId<SessionId>({ value: 'session-harborline' }),
          mountId: 'mount-nope',
          agentId: brandId<AgentId>({ value: 'agent-auto-scribe' }),
          output: extractScribeText(TEXT),
          sha: null,
          isDraft: false,
        },
      }),
    ).toMatchObject({ kind: 'failed' });
  });
});
