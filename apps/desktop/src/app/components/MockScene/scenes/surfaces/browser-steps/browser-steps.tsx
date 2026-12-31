import type { ComponentType } from 'react';
import { BrowserStepsScene } from './BrowserStepsScene';

export const BROWSER_STEPS_SCENES = {
  'browser-steps': () => <BrowserStepsScene state="work" />,
  'browser-steps-ask': () => <BrowserStepsScene state="ask" />,
  'browser-steps-ask-narrow': () => <BrowserStepsScene state="ask" isNarrow />,
  'browser-steps-closed': () => <BrowserStepsScene state="closed" />,
  'browser-steps-closed-failed': () => <BrowserStepsScene state="failedClosed" isNarrow />,
  'browser-steps-failed': () => <BrowserStepsScene state="failed" />,
  'browser-steps-many': () => <BrowserStepsScene state="many" />,
  'browser-steps-many-narrow': () => <BrowserStepsScene state="many" isNarrow />,
  'browser-steps-old': () => <BrowserStepsScene state="old" />,
} satisfies Readonly<Record<string, ComponentType>>;
