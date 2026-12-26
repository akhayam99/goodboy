import { useState } from 'react';
import type { CalendarSource } from '@goodboy/types';
import { ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ConnectedCalendarSource } from '../../../calendar/connect/ConnectedCalendarSource';
import { sourceNameOf } from '../../../calendar/connect/sourceNameOf';
import { connectedStateOf } from '../../model/connectedStateOf';
import { AccountListRow } from './AccountListRow';

type Props = {
  readonly source: CalendarSource;
};

const READ_ONLY = 'Read, never changed';

export const CalendarRow = ({ source }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const Icon = CONCEPT_ICONS.calendar;
  return (
    <AccountListRow
      id={source.id}
      glyph={<Icon size={ICON_SIZE.control} aria-hidden />}
      name={sourceNameOf({ source, isLong: true })}
      detail={source.host === null ? READ_ONLY : `${source.host} · ${READ_ONLY}`}
      state={connectedStateOf()}
      under={isOpen ? <ConnectedCalendarSource source={source} /> : null}
      onOpen={() => setIsOpen(!isOpen)}
    />
  );
};
