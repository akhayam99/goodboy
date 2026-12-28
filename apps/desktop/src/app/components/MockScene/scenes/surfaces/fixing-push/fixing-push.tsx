import type { ComponentType } from 'react';
import { FixingPushScene } from './FixingPushScene';

export const FIXING_PUSH_SCENES: Readonly<Record<string, ComponentType>> = {
  'fixing-push-rebase': () => <FixingPushScene kind="rebase" />,
  'fixing-push-plain': () => <FixingPushScene kind="push" />,
  'fixing-push-two': () => <FixingPushScene kind="two" />,
  'fixing-push-overview': () => <FixingPushScene kind="rebase" isOverview />,
};
