import { useEffect, useState } from 'react';
import { EmptyLine } from '@goodboy/ui';
import { isOffered } from '../../../../shared/platform/isOffered';
import { useAppStore } from '../../../../store';
import { CalendarConnectActions } from '../../../calendar/connect/CalendarConnectActions';
import { AccountsSection } from './AccountsSection';
import { CalendarRow } from './CalendarRow';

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
    <AccountsSection
      id="calendars"
      label="Calendars"
      rows={
        sources.length === 0
          ? null
          : sources.map((source) => <CalendarRow key={source.id} source={source} />)
      }
    >
      {isLoaded && sources.length === 0 ? <EmptyLine>{NO_CALENDAR}</EmptyLine> : null}
      <CalendarConnectActions
        isMacOffered={isOffered({ thing: 'systemCalendar' }) && !hasMacSource}
      />
    </AccountsSection>
  );
};
