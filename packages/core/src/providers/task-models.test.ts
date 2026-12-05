import { describe, expect, it, vi } from 'vitest';
import { PROVIDER_IDS, type TaskModelPreferences } from '@goodboy/types';
import { PROVIDER_CAPABILITIES } from './capabilities';
import { getCheapModel } from './cli-defaults';
import { resolveTaskModel } from './task-models';

describe('resolveTaskModel', () => {
  it('returns a valid stored preference', () => {
    const prefs: TaskModelPreferences = {
      summarizer: { providerId: 'anthropic', model: 'claude-haiku-4-5' },
    };

    expect(
      resolveTaskModel({
        task: 'summarizer',
        preferences: prefs,
        workspaceDefaultProviderId: 'codex',
        sessionDefaultProviderId: 'anthropic',
      }),
    ).toEqual({
      providerId: 'anthropic',
      model: 'haiku-4.5',
    });
  });

  it('keeps a stored effort alongside the model', () => {
    const prefs: TaskModelPreferences = {
      workflow_orchestrator: {
        providerId: 'anthropic',
        model: 'claude-sonnet-4-6',
        effort: 'high',
      },
    };

    expect(
      resolveTaskModel({
        task: 'workflow_orchestrator',
        preferences: prefs,
        workspaceDefaultProviderId: 'anthropic',
        sessionDefaultProviderId: 'anthropic',
      }),
    ).toEqual({
      providerId: 'anthropic',
      model: 'sonnet-4.6',
      effort: 'high',
    });
  });

  it('uses the default provider cheap model when no preference exists', () => {
    expect(
      resolveTaskModel({
        task: 'agent_naming',
        preferences: null,
        workspaceDefaultProviderId: 'anthropic',
        sessionDefaultProviderId: 'anthropic',
      }),
    ).toEqual({
      providerId: 'anthropic',
      model: 'haiku-5.5',
      effort: 'low',
    });
  });

  it('falls back when the stored model does not belong to its provider', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const prefs: TaskModelPreferences = {
      plan_generation: {
        providerId: 'anthropic',
        model: 'not-a-model',
      },
    };

    expect(
      resolveTaskModel({
        task: 'plan_generation',
        preferences: prefs,
        workspaceDefaultProviderId: 'codex',
        sessionDefaultProviderId: 'anthropic',
      }),
    ).toEqual({
      providerId: 'codex',
      model: 'gpt-6.2-sol',
      effort: 'medium',
    });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('invalid plan_generation model'));
    warn.mockRestore();
  });

  it('uses a mid model for anthropic rebase tasks', () => {
    expect(
      resolveTaskModel({
        task: 'rebase',
        preferences: null,
        workspaceDefaultProviderId: 'anthropic',
        sessionDefaultProviderId: 'anthropic',
      }),
    ).toEqual({
      providerId: 'anthropic',
      model: 'sonnet-5.5',
    });
  });

  it('rebases on the curated codex default', () => {
    expect(
      resolveTaskModel({
        task: 'rebase',
        preferences: null,
        workspaceDefaultProviderId: 'codex',
        sessionDefaultProviderId: 'anthropic',
      }),
    ).toEqual({
      providerId: 'codex',
      model: 'gpt-6.2-sol',
    });
  });

  it('decides orchestration on a mid model, never on the cheap one', () => {
    const anthropic = resolveTaskModel({
      task: 'workflow_orchestrator',
      preferences: null,
      workspaceDefaultProviderId: 'anthropic',
      sessionDefaultProviderId: 'anthropic',
    });
    const codex = resolveTaskModel({
      task: 'workflow_orchestrator',
      preferences: null,
      workspaceDefaultProviderId: 'codex',
      sessionDefaultProviderId: 'anthropic',
    });

    expect(anthropic).toEqual({ providerId: 'anthropic', model: 'sonnet-5.5', effort: 'medium' });
    expect(codex).toEqual({ providerId: 'codex', model: 'gpt-6.2-sol', effort: 'medium' });
    expect(anthropic.model).not.toBe(getCheapModel('anthropic'));
    expect(codex.model).not.toBe(getCheapModel('codex'));
  });

  it('picks a mid model for every provider except Gemini', () => {
    for (const providerId of PROVIDER_IDS.filter(
      (id) => id !== 'gemini' && id !== 'custom' && id !== 'acp',
    )) {
      const resolved = resolveTaskModel({
        task: 'workflow_orchestrator',
        preferences: null,
        workspaceDefaultProviderId: providerId,
        sessionDefaultProviderId: 'anthropic',
      });
      const descriptor = PROVIDER_CAPABILITIES[providerId].models.find(
        (model) => model.id === resolved.model,
      );

      expect(descriptor?.costTier, providerId).toBe('mid');
    }
  });

  it('uses a mid model for delegated question answers except on Gemini', () => {
    for (const providerId of PROVIDER_IDS.filter(
      (id) => id !== 'gemini' && id !== 'custom' && id !== 'acp',
    )) {
      const resolved = resolveTaskModel({
        task: 'question_delegate',
        preferences: null,
        workspaceDefaultProviderId: providerId,
        sessionDefaultProviderId: 'anthropic',
      });
      const descriptor = PROVIDER_CAPABILITIES[providerId].models.find(
        (model) => model.id === resolved.model,
      );

      expect(descriptor?.costTier, providerId).toBe('mid');
    }
  });

  it.each(['workflow_orchestrator', 'question_delegate'] as const)(
    'runs %s on Gemini on Hydrogen, the model every Google plan runs',
    (task) => {
      expect(
        resolveTaskModel({
          task,
          preferences: null,
          workspaceDefaultProviderId: 'gemini',
          sessionDefaultProviderId: 'anthropic',
        }),
      ).toEqual({ providerId: 'gemini', model: 'gemini-4-hydrogen', effort: 'medium' });
    },
  );

  it('prefers the current workspace provider over a captured session provider', () => {
    expect(
      resolveTaskModel({
        task: 'summarizer',
        preferences: null,
        workspaceDefaultProviderId: 'codex',
        sessionDefaultProviderId: 'anthropic',
      }),
    ).toEqual({ providerId: 'codex', model: 'gpt-6-luna', effort: 'low' });
  });

  it('preserves an explicit codex model variant', () => {
    const preferences: TaskModelPreferences = {
      summarizer: { providerId: 'codex', model: 'gpt-6.1-sol', effort: 'high' },
    };

    expect(
      resolveTaskModel({
        task: 'summarizer',
        preferences,
        workspaceDefaultProviderId: 'anthropic',
        sessionDefaultProviderId: 'anthropic',
      }),
    ).toEqual({ providerId: 'codex', model: 'gpt-6.1-sol', effort: 'high' });
  });

  it('passes a real effort for automatic tasks, so the CLI config never decides it', () => {
    expect(
      resolveTaskModel({
        task: 'workflow_orchestrator',
        preferences: null,
        workspaceDefaultProviderId: 'codex',
        sessionDefaultProviderId: 'anthropic',
      }).effort,
    ).toBe('medium');
  });

  it('fills the effort of a picked model that has none, and keeps a picked effort', () => {
    const picked = resolveTaskModel({
      task: 'summarizer',
      preferences: { summarizer: { providerId: 'codex', model: 'gpt-5.6-sol' } },
      workspaceDefaultProviderId: 'codex',
      sessionDefaultProviderId: 'codex',
    });
    expect(picked.effort).toBe('medium');

    const pinned = resolveTaskModel({
      task: 'summarizer',
      preferences: { summarizer: { providerId: 'codex', model: 'gpt-5.6-sol', effort: 'low' } },
      workspaceDefaultProviderId: 'codex',
      sessionDefaultProviderId: 'codex',
    });
    expect(pinned.effort).toBe('low');
  });

  it('leaves the effort of agent preselects to the agent spawn', () => {
    const draft = resolveTaskModel({
      task: 'pr_draft',
      preferences: null,
      workspaceDefaultProviderId: 'codex',
      sessionDefaultProviderId: 'codex',
    });
    expect(draft.effort).toBeUndefined();
  });

  it('moves a task to the next connected provider when the default is disconnected', () => {
    expect(
      resolveTaskModel({
        task: 'summarizer',
        preferences: null,
        workspaceDefaultProviderId: 'codex',
        sessionDefaultProviderId: 'codex',
        connectedProviders: ['anthropic'],
      }),
    ).toEqual({ providerId: 'anthropic', model: 'haiku-5.5', effort: 'low' });
  });

  it('uses the pinned fallback when the pinned provider is disconnected', () => {
    const preferences: TaskModelPreferences = {
      plan_generation: {
        providerId: 'codex',
        model: 'gpt-5.6-sol',
        effort: 'high',
        fallback: { providerId: 'gemini', model: 'gemini-3.1-pro', effort: 'high' },
      },
    };
    expect(
      resolveTaskModel({
        task: 'plan_generation',
        preferences,
        workspaceDefaultProviderId: 'anthropic',
        sessionDefaultProviderId: 'anthropic',
        connectedProviders: ['anthropic', 'gemini'],
      }),
    ).toEqual({ providerId: 'gemini', model: 'gemini-3.1-pro', effort: 'high' });
  });

  it('drafts plans on the newest Sonnet by default', () => {
    expect(
      resolveTaskModel({
        task: 'plan_generation',
        preferences: null,
        workspaceDefaultProviderId: 'anthropic',
        sessionDefaultProviderId: 'anthropic',
      }),
    ).toEqual({ providerId: 'anthropic', model: 'sonnet-5.5', effort: 'medium' });
  });

  it('moves an automatic task off a default provider at its usage limit', () => {
    expect(
      resolveTaskModel({
        task: 'summarizer',
        preferences: null,
        workspaceDefaultProviderId: 'anthropic',
        sessionDefaultProviderId: 'anthropic',
        connectedProviders: ['anthropic', 'codex'],
        atLimitProviders: ['anthropic'],
      }).providerId,
    ).toBe('codex');
  });
});
