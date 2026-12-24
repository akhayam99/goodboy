import type { ComponentType } from 'react';
import { BrowserStartScene } from './BrowserStartScene';

export const BROWSER_START_SCENES = {
  'browser-start': () => <BrowserStartScene state="open" />,
  'browser-start-failed': () => <BrowserStartScene state="failed" />,
  'browser-start-insecure': () => <BrowserStartScene state="insecure" />,
  'browser-start-moved': () => <BrowserStartScene state="moved" />,
  'browser-start-signin': () => <BrowserStartScene state="signin" />,
} satisfies Readonly<Record<string, ComponentType>>;
