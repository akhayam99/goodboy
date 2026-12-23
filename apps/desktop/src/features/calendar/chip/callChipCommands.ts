import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { ArmedCall, ChipAction, ChipDecision, ChipFrame, ChipView } from './callChipTypes';

type ArmParams = {
  readonly calls: ReadonlyArray<ArmedCall>;
};

type SnoozeParams = {
  readonly eventId: string;
  readonly at: number;
};

type ShowParams = {
  readonly view: ChipView;
  readonly height: number;
  readonly decision: ChipDecision | null;
};

type HeaderParams = {
  readonly isShown: boolean;
};

type ResizeParams = {
  readonly width: number;
  readonly height: number;
};

type ActParams = {
  readonly action: ChipAction;
};

export const callChipCommands = {
  arm: ({ calls }: ArmParams): Promise<number> =>
    invokeCommand<number>('calendar_alerts_arm', { calls }),
  snooze: ({ eventId, at }: SnoozeParams): Promise<boolean> =>
    invokeCommand<boolean>('calendar_alerts_snooze', { eventId, at }),
  show: ({ view, height, decision }: ShowParams): Promise<void> =>
    invokeCommand<void>('calendar_chip_show', { view, height, decision }),
  header: ({ isShown }: HeaderParams): Promise<void> =>
    invokeCommand<void>('calendar_chip_header', { isShown }),
  hide: (): Promise<void> => invokeCommand<void>('calendar_chip_hide'),
  dismiss: (): Promise<void> => invokeCommand<void>('calendar_chip_dismiss'),
  view: (): Promise<ChipFrame | null> => invokeCommand<ChipFrame | null>('calendar_chip_view'),
  resize: ({ width, height }: ResizeParams): Promise<void> =>
    invokeCommand<void>('calendar_chip_resize', { width, height }),
  act: ({ action }: ActParams): Promise<void> =>
    invokeCommand<void>('calendar_chip_act', { action }),
};
