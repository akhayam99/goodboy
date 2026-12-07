import type { ComponentType } from 'react';
import { TabRowsScene } from './TabRowsScene';

export const TAB_ROWS_SCENES: Readonly<Record<string, ComponentType>> = {
  'tab-rows-dark': () => <TabRowsScene theme="dark" isNarrow={false} />,
  'tab-rows-light': () => <TabRowsScene theme="light" isNarrow={false} />,
  'tab-rows-narrow-dark': () => <TabRowsScene theme="dark" isNarrow />,
  'tab-rows-narrow-light': () => <TabRowsScene theme="light" isNarrow />,
};
