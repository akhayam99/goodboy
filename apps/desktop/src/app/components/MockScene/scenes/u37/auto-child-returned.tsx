import type { ComponentType } from 'react';
import { AutoChildReturnedScene } from './AutoChildReturnedScene';

export const U37_AUTO_CHILD_RETURNED_SCENES: Readonly<Record<string, ComponentType>> = {
  'auto-asks-you': () => <AutoChildReturnedScene state="proposed" />,
};
