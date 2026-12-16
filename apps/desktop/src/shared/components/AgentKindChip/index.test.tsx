// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { tooltipTextOf } from '../../../__tests__/helpers/tooltip';
import { AgentKindChip } from '.';
import {
  AGENT_KIND_META,
  agentKindPalette,
  type AgentKind,
} from '../../../features/session/agent-kind';

afterEach(cleanup);

const EVERY_KIND = [
  'planner',
  'scout',
  'implementer',
  'debugger',
  'tester',
  'reviewer',
  'pr-reviewer',
  'docs',
  'report',
  'wireframe',
  'resolver',
  'rewriter',
  'scribe',
  'ci-debugger',
  'ci-fixer',
  'git',
  'auto',
  'generic',
] as const satisfies ReadonlyArray<AgentKind>;

const persistedKind = (value: string): AgentKind => JSON.parse(JSON.stringify(value));

describe('AgentKindChip', () => {
  it('renders the palette label for the given kind', () => {
    render(<AgentKindChip kind="planner" />);
    screen.getByText('Planner');
  });

  it('renders a different label for a different kind', () => {
    render(<AgentKindChip kind="implementer" />);
    screen.getByText('Implementer');
  });

  it('degrades to the stored value and a fallback icon on a kind the app does not know', () => {
    const { container } = render(<AgentKindChip kind={persistedKind('orchestrator')} />);
    screen.getByText('orchestr…');
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('leads every kind with its own icon from the kind registry, never a bare dot', () => {
    expect(EVERY_KIND).toHaveLength(Object.keys(AGENT_KIND_META).length);
    const icons = new Set(EVERY_KIND.map((kind) => agentKindPalette({ kind }).icon));
    for (const kind of EVERY_KIND) {
      const { container } = render(<AgentKindChip kind={kind} />);
      expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
      screen.getByText(agentKindPalette({ kind }).label);
      cleanup();
    }

    expect(icons.size).toBe(EVERY_KIND.length);
  });

  it('shows the title in a tooltip, never as a native attribute', () => {
    const { container } = render(<AgentKindChip kind="scout" title="scout agent" />);
    expect(container.querySelector('[title]')).toBeNull();
    expect(tooltipTextOf({ element: screen.getByText('Scout') })).toBe('scout agent');
  });

  it('renders the label density by default with the kind label, or the label it is given', () => {
    render(<AgentKindChip kind="debugger" label="Bug hunter" />);
    screen.getByText('Bug hunter');
    expect(screen.queryByText('Debugger')).toBeNull();
  });

  it('renders the glyph density as the kind icon named by its tooltip', () => {
    render(<AgentKindChip kind="planner" density="glyph" />);

    const glyph = screen.getByRole('img', { name: 'Planner' });
    expect(screen.queryByText('Planner')).toBeNull();
    expect(glyph.querySelector('svg')).not.toBeNull();
    expect(tooltipTextOf({ element: glyph })).toBe('Planner');
  });

  it('names the Auto role the Lead, beside an unchanged Generalist', () => {
    render(<AgentKindChip kind="auto" density="glyph" />);
    expect(screen.getByRole('img', { name: 'Lead' }).querySelector('svg')).not.toBeNull();
    cleanup();

    render(<AgentKindChip kind="generic" density="glyph" />);
    expect(screen.getByRole('img', { name: 'Generalist' }).querySelector('svg')).not.toBeNull();
  });

  it('lets a glyph name the step it stands for', () => {
    render(<AgentKindChip kind="tester" density="glyph" title="Cover the retry path" />);
    screen.getByRole('img', { name: 'Cover the retry path' });
  });

  it('tints only the icon of a labelled chip, with a faint wash and ring, and a neutral label', () => {
    const { container } = render(<AgentKindChip kind="reviewer" />);

    const chip = screen.getByText('Reviewer');
    expect(container.querySelector('svg.text-agent-check')).not.toBeNull();
    expect(chip.closest('[class*="text-agent-"]')).toBeNull();
    expect(chip.matches('[class~="bg-agent-check/8"][class~="ring-agent-check/25"]')).toBe(true);
  });

  it('gives roles of one kind of work the same tint and other kinds another', () => {
    const tintOf = (kind: AgentKind) => {
      const { container } = render(<AgentKindChip kind={kind} density="bare" />);
      const text = container
        .querySelector('[class*="text-agent-"]')
        ?.className.match(/text-agent-[a-z]+/)?.[0];
      cleanup();
      return text;
    };

    expect(tintOf('implementer')).toBe('text-agent-build');
    expect(tintOf('implementer')).toBe(tintOf('ci-fixer'));
    expect(tintOf('reviewer')).toBe(tintOf('tester'));
    expect(tintOf('implementer')).not.toBe(tintOf('reviewer'));
    expect(tintOf('scout')).not.toBe(tintOf('scribe'));
  });
});
