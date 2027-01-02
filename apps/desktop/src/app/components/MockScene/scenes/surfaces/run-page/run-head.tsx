import type { ComponentType } from 'react';
import { RunHeadScene } from './RunHeadScene';

export const RUN_HEAD_SCENES = {
  'run-head-lead-1200': () => <RunHeadScene head="lead" paneWidth={1200} />,
  'run-head-lead-1200-light': () => <RunHeadScene head="lead" paneWidth={1200} theme="light" />,
  'run-head-lead-560': () => <RunHeadScene head="lead" paneWidth={560} />,
  'run-head-lead-420': () => <RunHeadScene head="lead" paneWidth={420} />,
  'run-head-agent-1200': () => <RunHeadScene head="agent" paneWidth={1200} />,
  'run-head-agent-1200-light': () => <RunHeadScene head="agent" paneWidth={1200} theme="light" />,
  'run-head-agent-560': () => <RunHeadScene head="agent" paneWidth={560} />,
  'run-head-agent-420': () => <RunHeadScene head="agent" paneWidth={420} />,
  'run-head-long-1200': () => <RunHeadScene head="long" paneWidth={1200} />,
  'run-head-long-560': () => <RunHeadScene head="long" paneWidth={560} />,
  'run-head-long-420': () => <RunHeadScene head="long" paneWidth={420} />,
} satisfies Readonly<Record<string, ComponentType>>;
