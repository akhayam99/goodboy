import type { ComponentType } from 'react';
import { C07AutoFrame } from './c07/C07AutoFrame';
import type { C07Seed } from './c07/c07AutoSeed';

const WORKING: C07Seed = { state: 'working', place: 'auto' };
const PLAN: C07Seed = { state: 'plan', place: 'auto' };
const PLAN_CHANGES: C07Seed = { state: 'plan', place: 'auto', isChangeSent: true };
const LEAD_TIDY: C07Seed = { state: 'plan', place: 'auto', isLeadTidying: true };
const PLAN_REPLANNING: C07Seed = { state: 'plan', place: 'auto', planDock: 'replanning' };
const PLAN_FAILED: C07Seed = { state: 'plan', place: 'auto', planDock: 'failed' };
const PLAN_V2: C07Seed = { state: 'plan', place: 'auto', planDock: 'v2' };
const START: C07Seed = { state: 'working', place: 'start' };
const CHILD: C07Seed = { state: 'working', place: 'child', pane: 'implementer' };
const CHILD_DONE: C07Seed = { state: 'done', place: 'child', pane: 'tester' };

export const U25_C07_AUTO_SCENES = {
  'c07-auto-working': () => <C07AutoFrame seed={WORKING} />,
  'c07-auto-plan': () => <C07AutoFrame seed={PLAN} />,
  'c07-auto-plan-changes': () => <C07AutoFrame seed={PLAN_CHANGES} />,
  'c07-auto-lead-tidy': () => <C07AutoFrame seed={LEAD_TIDY} />,
  'c07-auto-plan-replanning': () => <C07AutoFrame seed={PLAN_REPLANNING} />,
  'c07-auto-plan-failed': () => <C07AutoFrame seed={PLAN_FAILED} />,
  'c07-auto-plan-v2': () => <C07AutoFrame seed={PLAN_V2} />,
  'c07-auto-start': () => <C07AutoFrame seed={START} />,
  'c07-auto-child': () => <C07AutoFrame seed={CHILD} />,
  'c07-auto-child-done': () => <C07AutoFrame seed={CHILD_DONE} />,
} satisfies Readonly<Record<string, ComponentType>>;
