import { describe, expect, it } from 'vitest';
import { delegationReasonTextOf } from './delegationReasonTextOf';

describe('delegationReasonTextOf', () => {
  it('words a known reason code', () => {
    expect(delegationReasonTextOf({ reason: 'deadline_passed' })).toBe('It ran out of time.');
  });

  it('words a report the role never wrote apart from one it could not save', () => {
    expect(delegationReasonTextOf({ reason: 'report_missing' })).toBe(
      'It ended without writing its report.',
    );
    expect(delegationReasonTextOf({ reason: 'artifact_persistence_failed' })).toBe(
      "Couldn't save its result.",
    );
  });

  it('words every need of a returned child without showing a code', () => {
    for (const reason of [
      'needs_shell',
      'needs_writer',
      'needs_role',
      'needs_decision',
      'needs_user',
    ]) {
      const text = delegationReasonTextOf({ reason });
      expect(text, reason).toMatch(/^It needs /);
      expect(text, reason).not.toContain('_');
    }
  });

  it('tells a missing shell from a denied command, and keeps the old code readable', () => {
    expect(delegationReasonTextOf({ reason: 'no_shell' })).toBe(
      'This kind of agent has no shell, so it could not run the commands of the task.',
    );
    expect(delegationReasonTextOf({ reason: 'command_denied' })).toBe(
      "A command it needed was denied by this run's permissions.",
    );
    expect(delegationReasonTextOf({ reason: 'needs_shell' })).not.toBeNull();
  });

  it('shows a sentence the failure already wrote for the person', () => {
    const reason =
      "Couldn't open the pull request: the branch isn't on GitHub yet. Push it and retry.";

    expect(delegationReasonTextOf({ reason })).toBe(reason);
  });

  it('hides an unknown code', () => {
    expect(delegationReasonTextOf({ reason: 'agent_not_created: spawn failed' })).toBeNull();
    expect(delegationReasonTextOf({ reason: 'something_new' })).toBeNull();
  });

  it('answers nothing for no reason', () => {
    expect(delegationReasonTextOf({ reason: null })).toBeNull();
  });
});
