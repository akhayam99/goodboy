import type { ComponentType } from 'react';
import { CentralColumnScene } from './CentralColumnScene';

export const U26_CENTRAL_SCENES: Readonly<Record<string, ComponentType>> = {
  'u26-central-log': () => <CentralColumnScene kind="mid" isLogOpen />,
};
