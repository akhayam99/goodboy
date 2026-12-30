import { describe, expect, it } from 'vitest';
import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import { getDefaultBinary } from './cli-defaults';
import { PROVIDER_FLAGS, providerFlags, providersOnSameBinary } from './providerFlags';

const idsWhere = (test: (id: ProviderId) => boolean): ReadonlyArray<ProviderId> =>
  PROVIDER_IDS.filter(test);

describe('PROVIDER_FLAGS', () => {
  it('has one row for every provider id', () => {
    expect(Object.keys(PROVIDER_FLAGS).sort()).toEqual([...PROVIDER_IDS].sort());
  });

  it('names the binary each provider runs, and getDefaultBinary reads the same row', () => {
    expect(
      Object.fromEntries(PROVIDER_IDS.map((id) => [id, providerFlags({ id }).binary])),
    ).toEqual({
      anthropic: 'claude',
      cursor: 'cursor-agent',
      codex: 'codex',
      gemini: 'agy',
      copilot: 'copilot',
      opencode: 'opencode',
      openrouter: 'opencode',
      moonshot: 'opencode',
      custom: 'opencode',
      acp: 'goodboy-acp',
    });
    for (const id of PROVIDER_IDS) {
      expect(getDefaultBinary(id), id).toBe(providerFlags({ id }).binary);
    }
  });

  it('groups the providers that share one binary, and nobody else', () => {
    expect(providersOnSameBinary({ id: 'opencode' })).toEqual([
      'opencode',
      'openrouter',
      'moonshot',
      'custom',
    ]);
    expect(providersOnSameBinary({ id: 'moonshot' })).toEqual([
      'opencode',
      'openrouter',
      'moonshot',
      'custom',
    ]);
    expect(providersOnSameBinary({ id: 'anthropic' })).toEqual(['anthropic']);
    expect(providersOnSameBinary({ id: 'gemini' })).toEqual(['gemini']);
    expect(providersOnSameBinary({ id: 'copilot' })).toEqual(['copilot']);
  });

  it('gives a store status slot to the four providers that have one, each its own', () => {
    const slotted = idsWhere((id) => providerFlags({ id }).statusSlot !== null);
    expect(slotted).toEqual(['anthropic', 'cursor', 'codex', 'gemini']);
    const slots = slotted.map((id) => providerFlags({ id }).statusSlot);
    expect(new Set(slots).size).toBe(slots.length);
  });

  it('sends an endpoint and a catalog from the database for the custom provider only', () => {
    expect(idsWhere((id) => providerFlags({ id }).hasCustomEndpoint)).toEqual(['custom']);
  });

  it('reads MCP servers per repository for cursor and per machine for codex', () => {
    expect(idsWhere((id) => providerFlags({ id }).isMcpPerRepo)).toEqual(['cursor']);
    expect(idsWhere((id) => providerFlags({ id }).hasMcpPluginServers)).toEqual(['cursor']);
    expect(idsWhere((id) => providerFlags({ id }).hasReadToolCallLines)).toEqual(['cursor']);
    expect(idsWhere((id) => providerFlags({ id }).canDraftWorkBrief)).toEqual([
      'anthropic',
      'codex',
    ]);
    expect(idsWhere((id) => providerFlags({ id }).warmTransport === 'streamJson')).toEqual([
      'anthropic',
    ]);
    expect(idsWhere((id) => providerFlags({ id }).warmTransport === 'acp')).toEqual([
      'copilot',
      'opencode',
      'openrouter',
      'moonshot',
    ]);
    expect(idsWhere((id) => providerFlags({ id }).warmTransport === null)).toEqual([
      'cursor',
      'codex',
      'gemini',
      'custom',
      'acp',
    ]);
    expect(idsWhere((id) => !providerFlags({ id }).hasBrandLogo)).toEqual(['custom', 'acp']);
    expect(idsWhere((id) => providerFlags({ id }).mcpCliName !== null)).toEqual([
      'cursor',
      'codex',
    ]);
  });

  it('sends a command and arguments from the database for agents you run only', () => {
    expect(idsWhere((id) => providerFlags({ id }).hasAcpAgent)).toEqual(['acp']);
  });

  it('replays the transcript as text for cursor, codex, gemini and agents you run only', () => {
    expect(idsWhere((id) => providerFlags({ id }).shouldReplayHistoryAsText)).toEqual([
      'cursor',
      'codex',
      'gemini',
      'acp',
    ]);
  });

  it('offers an account test for the providers whose CLI lists its models or answers an account call', () => {
    expect(idsWhere((id) => providerFlags({ id }).hasAccountTest)).toEqual([
      'anthropic',
      'cursor',
      'codex',
      'gemini',
      'copilot',
      'opencode',
    ]);
  });

  it('reads the model list as the account list on cursor, gemini and opencode only', () => {
    expect(idsWhere((id) => providerFlags({ id }).hasAccountModelList)).toEqual([
      'cursor',
      'gemini',
      'opencode',
    ]);
  });

  it('follows Allow and Deny rules for anthropic only', () => {
    expect(idsWhere((id) => providerFlags({ id }).canFollowRules)).toEqual(['anthropic']);
  });

  it('leaves codex alone without a call to Goodboy on Windows', () => {
    expect(idsWhere((id) => !providerFlags({ id }).canCallGoodboyOnWindows)).toEqual(['codex']);
  });
});
