import type { ComponentType } from 'react';
import { BrowserStartScene } from './BrowserStartScene';

export const BROWSER_START_SCENES = {
  'browser-start': () => <BrowserStartScene state="open" />,
  'browser-start-alone': () => <BrowserStartScene state="alone" />,
  'browser-start-brief': () => <BrowserStartScene state="brief" isWide />,
  'browser-start-brief-open': () => <BrowserStartScene state="brief" isWide isBriefOpen />,
  'browser-start-failed': () => <BrowserStartScene state="failed" />,
  'browser-start-insecure': () => <BrowserStartScene state="insecure" />,
  'browser-start-moved': () => <BrowserStartScene state="moved" />,
  'browser-start-old-brief': () => <BrowserStartScene state="oldBrief" isWide />,
  'browser-start-one-block': () => <BrowserStartScene state="oneBlock" isBriefOpen />,
  'browser-start-signin': () => <BrowserStartScene state="signin" />,
  'browser-start-wide': () => <BrowserStartScene state="wide" />,
} satisfies Readonly<Record<string, ComponentType>>;
