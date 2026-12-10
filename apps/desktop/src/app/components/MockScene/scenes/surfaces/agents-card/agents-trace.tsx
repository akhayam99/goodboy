import type { ComponentType } from 'react';
import { AgentsCardScene } from './AgentsCardScene';

const LEAD_NARROW_PX = 420;
const LEAD_WIDE_PX = 900;
const LEAD_HEIGHT_PX = 1100;

export const AGENTS_TRACE_SCENES = {
  'agents-trace-1-running-dark': () => (
    <AgentsCardScene count={1} phase="running" theme="dark" variant="trace" />
  ),
  'agents-trace-1-running-light': () => (
    <AgentsCardScene count={1} phase="running" theme="light" variant="trace" />
  ),
  'agents-trace-1-finished-dark': () => (
    <AgentsCardScene count={1} phase="finished" theme="dark" variant="trace" />
  ),
  'agents-trace-1-finished-light': () => (
    <AgentsCardScene count={1} phase="finished" theme="light" variant="trace" />
  ),
  'agents-trace-3-running-dark': () => (
    <AgentsCardScene count={3} phase="running" theme="dark" variant="trace" />
  ),
  'agents-trace-3-running-light': () => (
    <AgentsCardScene count={3} phase="running" theme="light" variant="trace" />
  ),
  'agents-trace-3-finished-dark': () => (
    <AgentsCardScene count={3} phase="finished" theme="dark" variant="trace" />
  ),
  'agents-trace-3-finished-light': () => (
    <AgentsCardScene count={3} phase="finished" theme="light" variant="trace" />
  ),
  'agents-trace-10-running-dark': () => (
    <AgentsCardScene count={10} phase="running" theme="dark" variant="trace" />
  ),
  'agents-trace-10-running-light': () => (
    <AgentsCardScene count={10} phase="running" theme="light" variant="trace" />
  ),
  'agents-trace-10-finished-dark': () => (
    <AgentsCardScene count={10} phase="finished" theme="dark" variant="trace" />
  ),
  'agents-trace-10-finished-light': () => (
    <AgentsCardScene count={10} phase="finished" theme="light" variant="trace" />
  ),
  'agents-trace-owner-dark': () => (
    <AgentsCardScene count={3} phase="running" theme="dark" variant="owner" />
  ),
  'agents-trace-owner-light': () => (
    <AgentsCardScene count={3} phase="running" theme="light" variant="owner" />
  ),
  'agents-trace-failed-dark': () => (
    <AgentsCardScene count={3} phase="failed" theme="dark" variant="trace" />
  ),
  'agents-trace-failed-light': () => (
    <AgentsCardScene count={3} phase="failed" theme="light" variant="trace" />
  ),
  'agents-trace-asking-dark': () => (
    <AgentsCardScene count={3} phase="asking" theme="dark" variant="trace" />
  ),
  'agents-trace-asking-light': () => (
    <AgentsCardScene count={3} phase="asking" theme="light" variant="trace" />
  ),
  'lead-transcript-narrow-dark': () => (
    <AgentsCardScene
      count={3}
      phase="lead"
      theme="dark"
      variant="lead"
      width={LEAD_NARROW_PX}
      height={LEAD_HEIGHT_PX}
    />
  ),
  'lead-transcript-narrow-light': () => (
    <AgentsCardScene
      count={3}
      phase="lead"
      theme="light"
      variant="lead"
      width={LEAD_NARROW_PX}
      height={LEAD_HEIGHT_PX}
    />
  ),
  'lead-transcript-wide-dark': () => (
    <AgentsCardScene
      count={3}
      phase="lead"
      theme="dark"
      variant="lead"
      width={LEAD_WIDE_PX}
      height={LEAD_HEIGHT_PX}
    />
  ),
  'lead-transcript-wide-light': () => (
    <AgentsCardScene
      count={3}
      phase="lead"
      theme="light"
      variant="lead"
      width={LEAD_WIDE_PX}
      height={LEAD_HEIGHT_PX}
    />
  ),
} satisfies Readonly<Record<string, ComponentType>>;
