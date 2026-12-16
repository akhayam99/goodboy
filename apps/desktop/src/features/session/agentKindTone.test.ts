import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AGENT_KIND_PALETTE, type AgentKind } from './agent-kind';
import { AGENT_TONES, agentTintOf, agentToneOf } from './agentKindTone';

const STYLES = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8');

const KINDS = [
  'auto',
  'generic',
  'implementer',
  'debugger',
  'resolver',
  'rewriter',
  'ci-fixer',
  'git',
  'reviewer',
  'pr-reviewer',
  'tester',
  'ci-debugger',
  'scout',
  'planner',
  'scribe',
  'docs',
  'report',
  'wireframe',
] as const satisfies ReadonlyArray<AgentKind>;

const MIN_HUE_DISTANCE = 40;

type HueParams = {
  readonly css: string;
  readonly tone: string;
};

const huesOf = ({ css, tone }: HueParams): ReadonlyArray<number> =>
  [
    ...css.matchAll(new RegExp(`--color-agent-${tone}: oklch\\([\\d.]+ [\\d.]+ ([\\d.]+)\\)`, 'g')),
  ].map((match) => Number(match[1]));

describe('agentToneOf', () => {
  it('covers every role of the palette', () => {
    expect([...KINDS].sort()).toEqual(Object.keys(AGENT_KIND_PALETTE).sort());
  });

  it('maps every role to one of at most five tones', () => {
    const used = new Set(KINDS.map((kind) => agentToneOf({ kind })));

    expect(AGENT_TONES.length).toBeLessThanOrEqual(5);
    expect([...used].sort()).toEqual([...AGENT_TONES].sort());
  });

  it('groups the roles an owner reads as one kind of work', () => {
    expect(agentToneOf({ kind: 'implementer' })).toBe('build');
    expect(agentToneOf({ kind: 'ci-fixer' })).toBe('build');
    expect(agentToneOf({ kind: 'reviewer' })).toBe('check');
    expect(agentToneOf({ kind: 'tester' })).toBe('check');
    expect(agentToneOf({ kind: 'scout' })).toBe('explore');
    expect(agentToneOf({ kind: 'scribe' })).toBe('write');
    expect(agentToneOf({ kind: 'docs' })).toBe('write');
    expect(agentToneOf({ kind: 'auto' })).toBe('lead');
  });

  it('is the only source of the palette colours, so no primitive picks its own', () => {
    for (const kind of KINDS) {
      const tint = agentTintOf({ kind });

      expect(AGENT_KIND_PALETTE[kind].fg).toBe(tint.fg);
      expect(AGENT_KIND_PALETTE[kind].bg).toBe(tint.bg);
      expect(AGENT_KIND_PALETTE[kind].wash).toBe(tint.wash);
      expect(AGENT_KIND_PALETTE[kind].ring).toBe(tint.ring);
    }
  });

  it('tints the icon, with only a faint wash and ring around it', () => {
    for (const tone of AGENT_TONES) {
      const kind = KINDS.find((candidate) => agentToneOf({ kind: candidate }) === tone) ?? 'auto';
      const tint = agentTintOf({ kind });

      expect(tint.fg).toBe(`text-agent-${tone}`);
      expect(tint.wash).toMatch(/^bg-agent-[a-z]+\/(?:[1-9]|1[0-5])$/);
      expect(tint.ring).toMatch(/^ring-agent-[a-z]+\/(?:[1-3][0-9])$/);
    }
  });
});

describe('the agent tone tokens', () => {
  const lightStart = STYLES.indexOf("html[data-theme='light'] {");
  const themes = [STYLES.slice(0, lightStart), STYLES.slice(lightStart)];

  it('exist in both themes with one hue each, kept apart from the others', () => {
    for (const scope of themes) {
      const hues = AGENT_TONES.map((tone) => huesOf({ css: scope, tone }));

      for (const own of hues) {
        expect(own).toHaveLength(1);
      }
      const flat = hues.map((own) => own[0] ?? 0);
      flat.forEach((first, index) => {
        flat.slice(index + 1).forEach((second) => {
          const distance = Math.abs(first - second) % 360;
          expect(Math.min(distance, 360 - distance)).toBeGreaterThanOrEqual(MIN_HUE_DISTANCE);
        });
      });
    }
  });

  it('read dark enough on the light theme and light enough on the dark one', () => {
    const lightness = ({ scope, tone }: { readonly scope: string; readonly tone: string }) =>
      Number(
        new RegExp(`--color-agent-${tone}: oklch\\(([\\d.]+) `).exec(scope)?.[1] ?? Number.NaN,
      );

    for (const tone of AGENT_TONES) {
      expect(lightness({ scope: themes[0] ?? '', tone })).toBeGreaterThanOrEqual(0.7);
      expect(lightness({ scope: themes[1] ?? '', tone })).toBeLessThanOrEqual(0.5);
    }
  });
});
