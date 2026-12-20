// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { workspaceDetailsLineOf } from './workspaceDetailsLineOf';

describe('workspaceDetailsLineOf', () => {
  it('joins who it is for and what it is', () => {
    expect(
      workspaceDetailsLineOf({
        workspace: { audience: 'client', description: 'Payments platform' },
      }),
    ).toBe('A client · Payments platform');
  });

  it('leaves out a field that is empty', () => {
    expect(workspaceDetailsLineOf({ workspace: { audience: 'team' } })).toBe('A team');
    expect(workspaceDetailsLineOf({ workspace: { description: 'Runbooks' } })).toBe('Runbooks');
  });

  it('returns nothing when both fields are empty', () => {
    expect(workspaceDetailsLineOf({ workspace: {} })).toBe('');
    expect(workspaceDetailsLineOf({ workspace: { description: '  ' } })).toBe('');
  });

  it('says Just you for a personal workspace', () => {
    expect(workspaceDetailsLineOf({ workspace: { audience: 'personal' } })).toBe('Just you');
  });
});
