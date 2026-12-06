import type { ComponentType } from 'react';
import { ChecksAnalyzeScene } from './ChecksAnalyzeScene';

export const U24_CHECKS_ANALYZE_SCENES: Readonly<Record<string, ComponentType>> = {
  'debugger-drawer-running': () => <ChecksAnalyzeScene phase="running" shouldOpenDrawer />,
  'debugger-drawer-proposal': () => <ChecksAnalyzeScene phase="proposal" shouldOpenDrawer />,
};
