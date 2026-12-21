// @vitest-environment node
import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { EMPTY_OVERRIDES, aWorkspace } from '@goodboy/types/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ProviderDisplayInfo } from '../../../features/providers/providers';
import { useAppStore } from '../../store';
import { voiceModelOf } from './voiceModelOf';

const WORKSPACE = aWorkspace({ name: 'Northwind' });

type ProviderParams = {
  readonly id: ProviderId;
};

const connected = ({ id }: ProviderParams): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: getCapabilities({ id }),
  connection: 'connected',
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

beforeEach(() => {
  useAppStore.setState({
    settings: {},
    sessions: [],
    providerLimits: {},
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    currentSessionId: null,
    providers: [connected({ id: 'anthropic' }), connected({ id: 'codex' })],
    workspaceOverrides: {
      [WORKSPACE.id]: {
        ...EMPTY_OVERRIDES,
        providerPool: [
          { id: 'codex', state: 'on' },
          { id: 'anthropic', state: 'on' },
        ],
      },
    },
  });
});

describe('voiceModelOf', () => {
  it('follows the workspace order with no session open', () => {
    expect(
      voiceModelOf({ state: useAppStore.getState(), sessionId: null, workspaceId: null })
        .providerId,
    ).toBe('codex');
  });

  it('uses the phrase workspace when it is given', () => {
    useAppStore.setState({ currentWorkspaceId: null });

    expect(
      voiceModelOf({
        state: useAppStore.getState(),
        sessionId: null,
        workspaceId: WORKSPACE.id,
      }).providerId,
    ).toBe('codex');
  });
});
