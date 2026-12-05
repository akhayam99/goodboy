import { terminalOutputBus } from './outputBus';

type Params = {
  readonly terminalId: string;
};

const decoder = new TextDecoder();

export const terminalOutputTextOf = ({ terminalId }: Params): string => {
  const tail = terminalOutputBus.tailOf({ terminalId });
  return tail === null ? '' : decoder.decode(tail.bytes);
};
