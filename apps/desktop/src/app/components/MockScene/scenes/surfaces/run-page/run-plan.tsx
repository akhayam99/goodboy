import type { ComponentType } from 'react';
import { RunPlanScene } from './RunPlanScene';

export const RUN_PLAN_SCENES = {
  'run-plan-blocked': () => <RunPlanScene plan="blocked" />,
  'run-plan-blocked-light': () => <RunPlanScene plan="blocked" theme="light" />,
  'run-plan-blocked-900': () => <RunPlanScene plan="blocked" paneWidth={900} />,
  'run-plan-blocked-900-light': () => <RunPlanScene plan="blocked" paneWidth={900} theme="light" />,
  'run-plan-blocked-480': () => <RunPlanScene plan="blocked" paneWidth={480} />,
  'run-plan-blocked-480-light': () => <RunPlanScene plan="blocked" paneWidth={480} theme="light" />,
  'run-plan-failed': () => <RunPlanScene plan="failed" />,
  'run-plan-failed-480': () => <RunPlanScene plan="failed" paneWidth={480} />,
  'run-plan-done': () => <RunPlanScene plan="done" />,
  'run-plan-changed': () => <RunPlanScene plan="changed" />,
} satisfies Readonly<Record<string, ComponentType>>;
