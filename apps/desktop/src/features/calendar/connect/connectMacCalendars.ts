import { brandId, type CalendarAccessState, type CalendarSourceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { calendarCommands } from './calendarCommands';
import { sourceNameOf } from './sourceNameOf';

type Params = {
  readonly nowMs: number;
};

export type MacConnectOutcome =
  | { readonly kind: 'connected' }
  | { readonly kind: 'refused'; readonly access: CalendarAccessState }
  | { readonly kind: 'failed'; readonly message: string };

const STORE_FAILED = "The calendar wasn't saved. Try again.";

export const connectMacCalendars = async ({ nowMs }: Params): Promise<MacConnectOutcome> => {
  let access: CalendarAccessState;
  try {
    access = await calendarCommands.requestAccess();
  } catch (error) {
    return { kind: 'failed', message: formatError(error) };
  }
  if (access !== 'granted') {
    return { kind: 'refused', access };
  }
  const added = await useAppStore.getState().addCalendarSource({
    source: {
      id: brandId<CalendarSourceId>({ value: crypto.randomUUID() }),
      kind: 'eventkit',
      label: sourceNameOf({ source: { kind: 'eventkit', label: '' }, isLong: true }),
      host: null,
      createdAt: nowMs,
    },
  });
  if (!added.isOk) {
    return { kind: 'failed', message: STORE_FAILED };
  }
  return { kind: 'connected' };
};
