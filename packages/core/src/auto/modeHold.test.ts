import { describe, expect, it } from 'vitest';
import { AUTO_LEVELS, toolModeOfLevel } from './level';
import { chosenModeOf, heldModeOf, levelWithin, toolModeWithin } from './modeHold';

describe('the mode a person chose', () => {
  it('is the workspace mode when the session holds a mode a level writes too', () => {
    expect(chosenModeOf({ workspaceMode: 'plan', sessionMode: 'bypassPermissions' })).toBe('plan');
    expect(chosenModeOf({ workspaceMode: 'bypassPermissions', sessionMode: 'default' })).toBe(
      'bypassPermissions',
    );
  });

  it('is Read only when the session holds it, because no level writes it', () => {
    expect(chosenModeOf({ workspaceMode: 'bypassPermissions', sessionMode: 'plan' })).toBe('plan');
    expect(chosenModeOf({ workspaceMode: null, sessionMode: 'plan' })).toBe('plan');
  });

  it('holds nothing when nobody chose', () => {
    expect(chosenModeOf({ workspaceMode: null, sessionMode: 'acceptEdits' })).toBe(
      'bypassPermissions',
    );
  });
});

describe('a level under the mode a person chose', () => {
  it.each(AUTO_LEVELS)('changes nothing at level %i under Full access', (level) => {
    const chosen = 'bypassPermissions';
    expect(levelWithin({ level, chosen })).toBe(level);
    expect(toolModeWithin({ level, chosen })).toBe(toolModeOfLevel({ level }));
    expect(heldModeOf({ level, chosen })).toBeNull();
  });

  it.each(AUTO_LEVELS)('writes nothing at level %i under Read only', (level) => {
    expect(toolModeWithin({ level, chosen: 'plan' })).toBe('plan');
    expect(levelWithin({ level, chosen: 'plan' })).toBe(1);
    expect(heldModeOf({ level, chosen: 'plan' })).toBe('plan');
  });

  it.each([
    [1, 'default', 1, null],
    [3, 'default', 1, 'default'],
    [1, 'acceptEdits', 1, null],
    [2, 'acceptEdits', 2, null],
    [5, 'acceptEdits', 2, 'acceptEdits'],
  ] as const)('at level %i under %s runs as level %i', (level, chosen, within, held) => {
    expect(levelWithin({ level, chosen })).toBe(within);
    expect(heldModeOf({ level, chosen })).toBe(held);
  });

  it('keeps the level when it is the stricter one', () => {
    expect(toolModeWithin({ level: 1, chosen: 'acceptEdits' })).toBe('default');
  });
});
