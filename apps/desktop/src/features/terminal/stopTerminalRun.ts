import { stringToBase64 } from './terminalDriver';
import { writeTerminalInput } from './writeTerminalInput';

type Params = {
  readonly terminalId: string;
};

const INTERRUPT = '\u0003';

export const stopTerminalRun = ({ terminalId }: Params): Promise<void> =>
  writeTerminalInput({ terminalId, encoded: stringToBase64({ value: INTERRUPT }) });
