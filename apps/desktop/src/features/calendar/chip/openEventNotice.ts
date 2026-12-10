import { applyCallNotice } from './applyCallNotice';
import type { ChipCall } from './callChipTypes';

type OpenParams = {
  readonly eventId: string;
};

type Params = {
  readonly call: ChipCall;
  readonly open: (params: OpenParams) => Promise<void>;
};

export const openEventNotice = async ({ call, open }: Params): Promise<void> => {
  await open({ eventId: call.id });
  applyCallNotice({ input: { kind: 'drop', callId: call.id } });
};
