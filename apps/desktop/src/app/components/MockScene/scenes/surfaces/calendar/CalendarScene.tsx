import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../../store';
import { AppFrame } from '../../audit/AppFrame';
import { seedFrameChromeStubs } from '../../audit/frameSeed';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { installCalendarScene, type CalendarSceneVariant } from './calendarSceneSeed';
import { seedCalendarDock } from './seedCalendarDock';

type Props = {
  readonly variant: CalendarSceneVariant;
  readonly width?: number;
  readonly isDockOpen?: boolean;
};

const CLICK_MS = 300;

type Click = {
  readonly labels: ReadonlyArray<string>;
  readonly selector: string;
};

const CLICKS: Readonly<Record<CalendarSceneVariant, Click>> = {
  day: { labels: [], selector: 'button' },
  open: { labels: ['Northwind sync'], selector: '[data-week-block] button' },
  late: { labels: ['Cascadia launch call'], selector: '[data-week-block] button' },
  week: { labels: [], selector: 'button' },
  empty: { labels: [], selector: 'button' },
  busy: { labels: [], selector: 'button' },
  quiet: { labels: [], selector: 'button' },
};

export const CalendarScene = ({ variant, width, isDockOpen = false }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    seedFrameChromeStubs();
    installCalendarScene({ variant });
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID });
    if (isDockOpen) {
      seedCalendarDock();
    }
    useAppStore.getState().openStudio({ studio: { kind: 'calendar' } });
    setIsReady(true);
  }, [variant, isDockOpen]);

  useSceneClicks({
    isReady,
    labels: CLICKS[variant].labels,
    selector: CLICKS[variant].selector,
    match: 'contains',
    intervalMs: CLICK_MS,
  });

  if (!isReady) {
    return null;
  }

  return (
    <div
      className="flex h-screen overflow-hidden bg-background text-foreground"
      style={width === undefined ? undefined : { width }}
    >
      <AppFrame view="calendar" hasPane={isDockOpen} />
    </div>
  );
};
