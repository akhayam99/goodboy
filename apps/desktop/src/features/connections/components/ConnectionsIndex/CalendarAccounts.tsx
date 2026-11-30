import { useEffect } from 'react';
import { EmptyLine, SectionHeader } from '@goodboy/ui';
import { currentPlatform } from '../../../../shared/platform';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { CalendarConnectActions } from '../../../calendar/connect/CalendarConnectActions';
import { ConnectedCalendarSource } from '../../../calendar/connect/ConnectedCalendarSource';

const NO_CALENDAR = 'See your meetings next to your agents. Goodboy only reads your calendar.';

export const CalendarAccounts = () => {
  const sources = useAppStore((state) => state.calendarSources);
  const hasMacSource = sources.some((source) => source.kind === 'eventkit');

  useEffect(() => {
    void useAppStore.getState().loadCalendarSources();
  }, []);

  return (
    <section
      aria-label={NAMES.calendar}
      data-connections-group="calendar"
      className="flex flex-col gap-3"
    >
      <SectionHeader label={NAMES.calendar} headingLevel={2} />
      {sources.length === 0 ? <EmptyLine>{NO_CALENDAR}</EmptyLine> : null}
      {sources.map((source) => (
        <ConnectedCalendarSource key={source.id} source={source} />
      ))}
      <CalendarConnectActions isMacOffered={currentPlatform() === 'darwin' && !hasMacSource} />
    </section>
  );
};
