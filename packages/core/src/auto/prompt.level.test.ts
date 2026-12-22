import { describe, expect, it } from 'vitest';
import { AUTO_LEVELS } from './level';
import { buildAutoSystemPrompt } from './prompt';

describe('Auto prompt levels', () => {
  it('asks for every child at level 1', () => {
    const prompt = buildAutoSystemPrompt({ level: 1 });

    expect(prompt).toContain('Initiative 1 of 5.');
    expect(prompt).toContain("Each child needs the user's Confirm to start");
    expect(prompt).toContain('One next step card at a time');
    expect(prompt).toContain('A doubt your own read cannot settle goes to the user');
    expect(prompt).not.toContain('Initiative 3 of 5');
  });

  it('asks before writers and pushes at level 2', () => {
    const prompt = buildAutoSystemPrompt({ level: 2 });

    expect(prompt).toContain('Initiative 2 of 5.');
    expect(prompt).toContain('Each writer, each push and each new project asks the user');
  });

  it('continues after plan approval and sends a doubt to a scout before the user at level 3', () => {
    const prompt = buildAutoSystemPrompt({ level: 3 });

    expect(prompt).toContain('Initiative 3 of 5.');
    expect(prompt).toContain('Once the user approves a plan, writers start without asking');
    expect(prompt).toContain(
      'A light scout that knows the product settles doubts before the user is asked',
    );
  });

  it.each([3, 4, 5] as const)('says at level %s when a force push goes without asking', (level) => {
    expect(buildAutoSystemPrompt({ level })).toContain(
      'Force pushing its own branch needs no asking.',
    );
  });

  it.each([1, 2] as const)('says nothing of a free force push at level %s', (level) => {
    expect(buildAutoSystemPrompt({ level })).not.toContain('needs no asking');
  });

  it('lets level 4 decide', () => {
    const prompt = buildAutoSystemPrompt({ level: 4 });

    expect(prompt).toContain('Initiative 4 of 5.');
    expect(prompt).toContain('Decide and delegate without proposing');
  });

  it('never asks the user inside the goal at level 5', () => {
    const prompt = buildAutoSystemPrompt({ level: 5 });

    expect(prompt).toContain('Initiative 5 of 5.');
    expect(prompt).toContain('Never ask the user inside the goal');
    expect(prompt).toContain('a light scout that knows the product settles doubts. You close');
    expect(prompt).toContain('You close the work when the goal is met');
  });

  it('defaults to level 3', () => {
    expect(buildAutoSystemPrompt({})).toBe(buildAutoSystemPrompt({ level: 3 }));
  });

  for (const level of AUTO_LEVELS) {
    it(`keeps every level inside the goal and the shared floors at ${level}`, () => {
      const prompt = buildAutoSystemPrompt({ level });

      expect(prompt).toContain('Never release, deploy or publish; stay inside the goal');
      expect(prompt).toContain('Never end a turn with a yes or no question in prose');
      expect(prompt).toContain('a choice is a proposal card');
      expect(prompt).toContain('A reviewer always joins a force push');
      expect(prompt).toContain('NEVER STOP AT "I CANNOT"');
      expect(prompt).toContain('"action":"mount"');
      expect(prompt).toContain('a project on a branch the user named, written as given');
    });
  }
});
