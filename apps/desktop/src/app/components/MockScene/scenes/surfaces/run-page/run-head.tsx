import type { ComponentType } from 'react';
import { RunHeadScene } from './RunHeadScene';

export const RUN_HEAD_SCENES = {
  'run-head-lead-1200': () => <RunHeadScene head="lead" paneWidth={1200} />,
  'run-head-lead-1200-light': () => <RunHeadScene head="lead" paneWidth={1200} theme="light" />,
  'run-head-lead-800': () => <RunHeadScene head="lead" paneWidth={800} />,
  'run-head-lead-420': () => <RunHeadScene head="lead" paneWidth={420} />,
  'run-head-agent-1200': () => <RunHeadScene head="agent" paneWidth={1200} />,
  'run-head-agent-1200-light': () => <RunHeadScene head="agent" paneWidth={1200} theme="light" />,
  'run-head-agent-800': () => <RunHeadScene head="agent" paneWidth={800} />,
  'run-head-agent-420': () => <RunHeadScene head="agent" paneWidth={420} />,
  'run-head-long-1200': () => <RunHeadScene head="long" paneWidth={1200} />,
  'run-head-long-800': () => <RunHeadScene head="long" paneWidth={800} />,
  'run-head-long-420': () => <RunHeadScene head="long" paneWidth={420} />,
} satisfies Readonly<Record<string, ComponentType>>;
