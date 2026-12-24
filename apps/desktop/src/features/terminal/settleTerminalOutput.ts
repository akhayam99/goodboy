import { invokeTerminalSnapshot } from './terminal';

type Params = {
  readonly terminalId: string;
  readonly fromOffset: number | null;
};

const POLL_MS = 150;
const MAX_POLLS = 10;

const nextPoll = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, POLL_MS);
  });

export const settleTerminalOutput = async ({ terminalId, fromOffset }: Params): Promise<void> => {
  let last = fromOffset;
  let hasMoved = false;
  for (let poll = 0; poll < MAX_POLLS; poll += 1) {
    await nextPoll();
    let offset: number;
    try {
      offset = (await invokeTerminalSnapshot(terminalId)).offset;
    } catch {
      return;
    }
    if (hasMoved && offset === last) {
      return;
    }
    hasMoved = hasMoved || last === null || offset !== last;
    last = offset;
  }
};
