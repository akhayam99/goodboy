import { describe, expect, it } from 'vitest';
import type { WorkspaceId } from '@goodboy/types';
import {
  fallbackWorkDrafter,
  isDrafterProvider,
  parseWorkDrafter,
  serializeWorkDrafter,
  workDrafterSettingKey,
} from './workDrafter';

describe('work drafter setting', () => {
  it('keeps one key per workspace', () => {
    expect(workDrafterSettingKey({ workspaceId: 'ws-harborline' as WorkspaceId })).toBe(
      'chat.workDrafter.ws-harborline',
    );
    expect(workDrafterSettingKey({ workspaceId: 'ws-northwind' as WorkspaceId })).not.toBe(
      workDrafterSettingKey({ workspaceId: 'ws-harborline' as WorkspaceId }),
    );
  });

  it('reads back what it wrote', () => {
    const choice = { provider: 'anthropic', model: 'sonnet-5' } as const;

    expect(parseWorkDrafter({ raw: serializeWorkDrafter({ choice }) })).toEqual(choice);
  });

  it('ignores a missing, broken or unusable value', () => {
    expect(parseWorkDrafter({ raw: null })).toBeNull();
    expect(parseWorkDrafter({ raw: '' })).toBeNull();
    expect(parseWorkDrafter({ raw: 'not json' })).toBeNull();
    expect(
      parseWorkDrafter({ raw: '{"provider":"anthropic","model":"retired-model"}' }),
    ).toBeNull();
    expect(parseWorkDrafter({ raw: '{"provider":"cursor","model":"auto"}' })).toBeNull();
    expect(parseWorkDrafter({ raw: '{"provider":"anthropic"}' })).toBeNull();
    expect(parseWorkDrafter({ raw: '[]' })).toBeNull();
  });

  it('drafts on Claude and Codex, never on Cursor, which cannot run with no tools', () => {
    expect(isDrafterProvider({ provider: 'anthropic' })).toBe(true);
    expect(isDrafterProvider({ provider: 'codex' })).toBe(true);
    expect(isDrafterProvider({ provider: 'cursor' })).toBe(false);
    expect(isDrafterProvider({ provider: 'opencode' })).toBe(false);
  });

  it('drafts on the model of the chat when its provider can draft', () => {
    expect(
      fallbackWorkDrafter({
        chat: { provider: 'codex', model: 'gpt-6.1-sol' },
        connected: ['anthropic', 'codex'],
      }),
    ).toEqual({ provider: 'codex', model: 'gpt-6.1-sol' });
  });

  it('drafts a Cursor chat on a connected provider that can draft', () => {
    const choice = fallbackWorkDrafter({
      chat: { provider: 'cursor', model: 'auto' },
      connected: ['cursor', 'codex'],
    });
    expect(choice.provider).toBe('codex');
  });
});
