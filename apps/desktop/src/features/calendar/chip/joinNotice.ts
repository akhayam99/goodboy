import { applyCallNotice } from './applyCallNotice';
import { applyChipInput } from './applyChipInput';
import type { CallNotice } from './callNoticeTypes';

type JoinParams = {
  readonly link: string;
};

type Params = {
  readonly notice: CallNotice;
  readonly join: (params: JoinParams) => Promise<boolean>;
};

export const joinNotice = async ({ notice, join }: Params): Promise<void> => {
  const { call, phase } = notice;
  const { link } = call;
  if (link === null) {
    return;
  }
  if (phase !== 'check-link' && !call.isLinkTrusted) {
    applyCallNotice({ input: { kind: 'check', callId: call.id } });
    return;
  }
  if (await join({ link })) {
    applyCallNotice({ input: { kind: 'drop', callId: call.id } });
    applyChipInput({ input: { kind: 'joined', call }, now: Date.now() });
  }
};
