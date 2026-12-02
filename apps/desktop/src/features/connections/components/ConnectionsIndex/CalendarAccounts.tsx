import { useEffect, useState } from 'react';
import { EmptyLine, SectionHeader } from '@goodboy/ui';
import { currentPlatform } from '../../../../shared/platform';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { CalendarConnectActions } from '../../../calendar/connect/CalendarConnectActions';
import { ConnectedCalendarSource } from '../../../calendar/connect/ConnectedCalendarSource';

const NO_CALENDAR = 'See your meetings next to your agents. Your calendar is read, never changed.';

export const CalendarAccounts = () => {
  const sources = useAppStore((state) => state.calendarSources);
  const [isLoaded, setIsLoaded] = useState(false);
  const hasMacSource = sources.some((source) => source.kind === 'eventkit');

  useEffect(() => {
    let isLive = true;
    void useAppStore
      .getState()
      .loadCalendarSources()
      .then(() => {
        if (isLive) {
          setIsLoaded(true);
        }
      });
    return () => {
      isLive = false;
    };
  }, []);

  return (
    <section
      aria-label={NAMES.calendar}
      data-connections-group="calendar"
      className="flex flex-col gap-3"
    >
      <SectionHeader label={NAMES.calendar} headingLevel={2} />
      {isLoaded && sources.length === 0 ? <EmptyLine>{NO_CALENDAR}</EmptyLine> : null}
      {sources.map((source) => (
        <ConnectedCalendarSource key={source.id} source={source} />
      ))}
      <CalendarConnectActions isMacOffered={currentPlatform() === 'darwin' && !hasMacSource} />
    </section>
  );
};
