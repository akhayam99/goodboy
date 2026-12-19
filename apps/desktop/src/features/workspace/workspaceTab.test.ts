// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DEFAULT_WORKSPACE_TAB, WORKSPACE_TABS, workspaceTabOf } from './workspaceTab';

describe('workspaceTabOf', () => {
  it('lists Overview first and opens on it', () => {
    expect(WORKSPACE_TABS[0].value).toBe('overview');
    expect(DEFAULT_WORKSPACE_TAB).toBe('overview');
  });

  it('opens on Overview when the address names no tab', () => {
    expect(workspaceTabOf({ tab: null })).toBe('overview');
    expect(workspaceTabOf({ tab: undefined })).toBe('overview');
  });

  it('opens on Overview for a tab it does not know', () => {
    expect(workspaceTabOf({ tab: 'unknown' })).toBe('overview');
  });

  it('keeps a tab it knows', () => {
    expect(workspaceTabOf({ tab: 'projects' })).toBe('projects');
    expect(workspaceTabOf({ tab: 'rules' })).toBe('rules');
    expect(workspaceTabOf({ tab: 'models' })).toBe('models');
  });
});
