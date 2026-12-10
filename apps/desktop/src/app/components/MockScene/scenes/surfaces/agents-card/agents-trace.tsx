import type { ComponentType } from 'react';
import { AgentsCardScene } from './AgentsCardScene';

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
} satisfies Readonly<Record<string, ComponentType>>;
