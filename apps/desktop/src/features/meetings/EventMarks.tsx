import { useCallback, useMemo, type ReactNode } from 'react';
import type { WeekGridMarksParams } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../store';
import { MeetingGridMarks } from './components/MeetingGridMarks';
import { eventMarksOf } from './eventMarksOf';
import { useMeetingsLoad } from './hooks/useMeetingsLoad';

type RenderMarks = (params: WeekGridMarksParams) => ReactNode;

type MarksParams = {
  readonly renderMarks: RenderMarks;
};

type Props = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly children: (params: MarksParams) => ReactNode;
};

export const EventMarks = ({ events, children }: Props) => {
  useMeetingsLoad();
  const list = useAppStore((state) => state.meetingsList);
  const marked = useMemo(() => eventMarksOf({ events, list }), [events, list]);
  const renderMarks = useCallback(
    ({ blockKey }: WeekGridMarksParams) => {
      const marks = marked.get(blockKey);
      return marks === undefined ? null : <MeetingGridMarks marks={marks} />;
    },
    [marked],
  );
  return children({ renderMarks });
};
