import type { ReactNode } from 'react';
import type { useHomeModel } from '../hooks/useHomeModel';
import type { HomeDoor } from '../model/briefPart';
import { outagesByReturnOf } from '../model/outagesByReturnOf';
import { AheadRowView } from './AheadRowView';
import { BehindList } from './BehindList';
import { OutageRow } from './OutageRow';
import { ReadyRow } from './ReadyRow';
import { TraceRowView } from './TraceRowView';
import { WorkRow } from './WorkRow';

type Props = {
  readonly id: string;
  readonly door: Exclude<HomeDoor, 'waiting'>;
  readonly model: ReturnType<typeof useHomeModel>;
};

type RowsParams = Pick<Props, 'door' | 'model'>;

const LABEL: Readonly<Record<Props['door'], string>> = {
  working: 'At work',
  ready: 'Ready to merge',
  done: 'What happened',
  day: 'Later today',
  limit: 'When each account is back',
};

const behindRowsOf = ({ door, model }: RowsParams): ReadonlyArray<ReactNode> => {
  const { now } = model;
  switch (door) {
    case 'working':
      return model.running.map((session) => (
        <WorkRow key={session.id} session={session} now={now} />
      ));
    case 'ready':
      return model.ready.map((item) => <ReadyRow key={item.sessionId} item={item} />);
    case 'done':
      return model.trace.map((row) => <TraceRowView key={row.id} row={row} now={now} />);
    case 'day':
      return model.ahead.rows.map((row) => <AheadRowView key={row.id} row={row} now={now} />);
    case 'limit':
      return outagesByReturnOf({ outages: model.outages }).map((outage) => (
        <OutageRow key={outage.providerId} outage={outage} now={now} />
      ));
    default: {
      const exhaustive: never = door;
      return exhaustive;
    }
  }
};

export const Behind = ({ id, door, model }: Props) => (
  <BehindList id={id} label={LABEL[door]} rows={behindRowsOf({ door, model })} />
);
