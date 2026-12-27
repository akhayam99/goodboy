import type { ComponentType } from 'react';
import { HomePlaceScene } from './HomePlaceScene';

export const HOME_PLACE_SCENES = {
  'home-full': () => <HomePlaceScene theme="dark" day="full" />,
  'home-full-light': () => <HomePlaceScene theme="light" day="full" />,
  'home-life': () => <HomePlaceScene theme="dark" day="life" />,
  'home-life-light': () => <HomePlaceScene theme="light" day="life" />,
  'home-crowd': () => <HomePlaceScene theme="dark" day="crowd" />,
  'home-quiet': () => <HomePlaceScene theme="dark" day="quiet" />,
  'home-quiet-light': () => <HomePlaceScene theme="light" day="quiet" />,
  'home-quiet-one': () => <HomePlaceScene theme="dark" day="one" />,
  'home-quiet-one-light': () => <HomePlaceScene theme="light" day="one" />,
  'home-quiet-open': () => <HomePlaceScene theme="dark" day="open" />,
  'home-quiet-open-light': () => <HomePlaceScene theme="light" day="open" />,
  'home-first': () => <HomePlaceScene theme="dark" day="first" />,
  'home-first-light': () => <HomePlaceScene theme="light" day="first" />,
  'home-limit': () => <HomePlaceScene theme="dark" day="limit" />,
  'home-no-calendar': () => <HomePlaceScene theme="dark" day="nocal" />,
} satisfies Readonly<Record<string, ComponentType>>;
