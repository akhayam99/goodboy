import { describe, expect, it } from 'vitest';
import { roleToolsOf } from './roleToolsOf';

describe('roleToolsOf', () => {
  it('gives an Auto child the tool flags of its role', () => {
    const flags = roleToolsOf({ confinedRole: 'scribe', isAutoChild: true });
    expect(flags?.tools).toEqual(['Read', 'Grep', 'Glob', 'Bash']);
    expect(flags?.allowed).toContain('Bash(gh pr comment:*)');
    expect(flags?.denied).toContain('Bash(git push:*)');
  });

  it('gives nothing to the Lead, a turn the person starts or an unknown role', () => {
    expect(roleToolsOf({ confinedRole: 'auto', isAutoChild: false })).toBeNull();
    expect(roleToolsOf({ confinedRole: 'scribe', isAutoChild: false })).toBeNull();
    expect(roleToolsOf({ confinedRole: undefined, isAutoChild: true })).toBeNull();
    expect(roleToolsOf({ confinedRole: 'auto', isAutoChild: true })).toBeNull();
  });
});
