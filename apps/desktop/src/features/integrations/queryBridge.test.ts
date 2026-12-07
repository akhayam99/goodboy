// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@tauri-apps/api/core', () => ({ invoke }));

import { isQueryBridgeServing, queryBridgeInvocation } from './queryBridge';

describe('queryBridgeInvocation', () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it('asks the backend for the form of one provider', async () => {
    invoke.mockResolvedValueOnce('& "$env:GOODBOY_BIN" query');

    await expect(queryBridgeInvocation({ provider: 'codex' })).resolves.toBe(
      '& "$env:GOODBOY_BIN" query',
    );
    expect(invoke).toHaveBeenCalledWith('query_bridge_invocation', { provider: 'codex' });
  });

  it('falls back to the bash form when the command is unreachable', async () => {
    invoke.mockRejectedValueOnce(new Error('command not found'));

    await expect(queryBridgeInvocation({ provider: 'codex' })).resolves.toBe(
      '"$GOODBOY_BIN" query',
    );
  });
});

describe('isQueryBridgeServing', () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it('reports what the backend answers', async () => {
    invoke.mockResolvedValueOnce(true);

    await expect(isQueryBridgeServing()).resolves.toBe(true);
    expect(invoke).toHaveBeenCalledWith('query_bridge_serving');
  });

  it('reports a bridge that is not serving', async () => {
    invoke.mockResolvedValueOnce(false);

    await expect(isQueryBridgeServing()).resolves.toBe(false);
  });

  it('fails closed when the command cannot be reached', async () => {
    invoke.mockRejectedValueOnce(new Error('command not found'));

    await expect(isQueryBridgeServing()).resolves.toBe(false);
  });
});
