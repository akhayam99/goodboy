import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { ArmedCall, ChipAction, ChipDecision, ChipFrame } from './callChipTypes';
import type { ChipFace } from './chipFaceTypes';

export type ChipAnchor = Readonly<{
  isRight: boolean;
  isBottom: boolean;
}>;

type ArmParams = {
  readonly calls: ReadonlyArray<ArmedCall>;
};

type ShowParams = {
  readonly view: ChipFace;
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
  show: ({ view, decision }: ShowParams): Promise<void> =>
    invokeCommand<void>('calendar_chip_show', { view, decision }),
  header: ({ isShown }: HeaderParams): Promise<void> =>
    invokeCommand<void>('calendar_chip_header', { isShown }),
  hide: (): Promise<void> => invokeCommand<void>('calendar_chip_hide'),
  dismiss: (): Promise<void> => invokeCommand<void>('calendar_chip_dismiss'),
  view: (): Promise<ChipFrame | null> => invokeCommand<ChipFrame | null>('calendar_chip_view'),
  resize: ({ width, height }: ResizeParams): Promise<ChipAnchor | null> =>
    invokeCommand<ChipAnchor | null>('calendar_chip_resize', { width, height }),
  act: ({ action }: ActParams): Promise<void> =>
    invokeCommand<void>('calendar_chip_act', { action }),
};
