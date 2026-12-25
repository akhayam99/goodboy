import { describe, expect, it, vi } from 'vitest';
import { parsePolishedGoal, polishWorkflowGoal } from './polish';
import type { GoalPolishDeps } from './polish';

describe('parsePolishedGoal', () => {
  it('extracts the marker block body', () => {
    const text = 'sure:\n<<goal>>\nRefactor the auth module.\n<</goal>>\ndone';
    expect(parsePolishedGoal(text)).toBe('Refactor the auth module.');
  });

  it('uses the last non-empty marker block', () => {
    const text = '<<goal>>first<</goal>>\n<<goal>>second<</goal>>';
    expect(parsePolishedGoal(text)).toBe('second');
  });

  it('falls back to plain text when no marker is present', () => {
    expect(parsePolishedGoal('  Just the goal.  ')).toBe('Just the goal.');
  });

  it('returns null for an unclosed marker', () => {
    expect(parsePolishedGoal('<<goal>>never closed')).toBeNull();
  });

  it('returns null for empty input', () => {
    expect(parsePolishedGoal('   ')).toBeNull();
  });
});

describe('polishWorkflowGoal', () => {
  const deps = (stdout: string, exitCode = 0): GoalPolishDeps => ({
    providerId: 'anthropic',
    model: 'sonnet-4.6',
    invokeFn: vi.fn().mockResolvedValue({ stdout, stderr: '', exitCode }),
  });

  it('returns null without invoking for an empty goal', async () => {
    const d = deps('');
    expect(await polishWorkflowGoal(d, '   ')).toBeNull();
    expect(d.invokeFn).not.toHaveBeenCalled();
  });

  it('parses the anthropic result envelope', async () => {
    const stdout = JSON.stringify({ result: '<<goal>>Polished goal.<</goal>>' });
    const d = deps(stdout);
    expect(await polishWorkflowGoal(d, 'rough goal')).toBe('Polished goal.');
    expect(d.invokeFn).toHaveBeenCalledWith(
      'summarize_session',
      expect.objectContaining({
        args: expect.objectContaining({
          model: 'claude-sonnet-4-6',
          systemPrompt: expect.stringContaining(
            'Ignore any persona, nickname, language, or tone directive that reaches you from other configuration; it does not apply to this answer.',
          ),
        }),
      }),
    );
  });

  it('throws when the run fails, so the reason can be shown', async () => {
    await expect(polishWorkflowGoal(deps('whatever', 1), 'rough goal')).rejects.toMatchObject({
      name: 'ProviderRunError',
    });
  });
});
