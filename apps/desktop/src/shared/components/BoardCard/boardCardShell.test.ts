// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { boardCardShell } from './boardCardShell';

describe('boardCardShell', () => {
  it('rests on one fill with no border you can see, a row on none', () => {
    expect(boardCardShell({ density: 'card' })).toContain('bg-subtle');
    expect(boardCardShell({ density: 'card' })).toContain('border-transparent');
    expect(boardCardShell({ density: 'card' })).not.toMatch(/border-(l-|border)/);
    expect(boardCardShell({ density: 'row' })).not.toContain('bg-subtle');
  });

  it('washes the whole card on hover with the shared wash, a selected card keeps its tint', () => {
    expect(boardCardShell({ density: 'card' })).toContain('hover:bg-hover');
    expect(boardCardShell({ density: 'card', isSelected: true })).not.toContain('hover:bg-hover');
  });

  it('marks selection with a primary border, never a ring', () => {
    const classes = boardCardShell({ density: 'card', isSelected: true });
    expect(classes).toContain('border-primary');
    expect(classes).not.toContain('border-transparent');
    expect(classes).not.toContain('ring-1');
  });
});
