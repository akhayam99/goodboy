import type { ComponentType } from 'react';
import { RunBoxScene } from './RunBoxScene';

export const RUN_BOX_SCENES = {
  'run-box-idle': () => <RunBoxScene box="idle" />,
  'run-box-no-limit': () => <RunBoxScene box="no-limit" />,
  'run-box-running': () => <RunBoxScene box="running" />,
  'run-box-near': () => <RunBoxScene box="near" />,
  'run-box-near-light': () => <RunBoxScene box="near" theme="light" />,
  'run-box-near-420': () => <RunBoxScene box="near" paneWidth={420} />,
  'run-box-limit': () => <RunBoxScene box="limit" />,
  'run-box-limit-420': () => <RunBoxScene box="limit" paneWidth={420} />,
  'run-box-not-read': () => <RunBoxScene box="not-read" />,
} satisfies Readonly<Record<string, ComponentType>>;
