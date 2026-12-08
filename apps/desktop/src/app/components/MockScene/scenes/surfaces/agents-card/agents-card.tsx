import type { ComponentType } from 'react';
import { AgentsCardScene } from './AgentsCardScene';

export const AGENTS_CARD_SCENES = {
  'agents-card-1-running-dark': () => <AgentsCardScene count={1} phase="running" theme="dark" />,
  'agents-card-1-running-light': () => <AgentsCardScene count={1} phase="running" theme="light" />,
  'agents-card-1-finished-dark': () => <AgentsCardScene count={1} phase="finished" theme="dark" />,
  'agents-card-1-finished-light': () => (
    <AgentsCardScene count={1} phase="finished" theme="light" />
  ),
  'agents-card-3-running-dark': () => <AgentsCardScene count={3} phase="running" theme="dark" />,
  'agents-card-3-running-light': () => <AgentsCardScene count={3} phase="running" theme="light" />,
  'agents-card-3-finished-dark': () => <AgentsCardScene count={3} phase="finished" theme="dark" />,
  'agents-card-3-finished-light': () => (
    <AgentsCardScene count={3} phase="finished" theme="light" />
  ),
  'agents-card-10-running-dark': () => <AgentsCardScene count={10} phase="running" theme="dark" />,
  'agents-card-10-running-light': () => (
    <AgentsCardScene count={10} phase="running" theme="light" />
  ),
  'agents-card-10-finished-dark': () => (
    <AgentsCardScene count={10} phase="finished" theme="dark" />
  ),
  'agents-card-10-finished-light': () => (
    <AgentsCardScene count={10} phase="finished" theme="light" />
  ),
  'agents-card-pushed-dark': () => <AgentsCardScene count={3} phase="pushed" theme="dark" />,
  'agents-card-pushed-light': () => <AgentsCardScene count={3} phase="pushed" theme="light" />,
} satisfies Readonly<Record<string, ComponentType>>;
