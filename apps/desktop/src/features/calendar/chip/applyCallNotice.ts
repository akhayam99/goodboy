import { useCallNoticeStore } from './callNoticeStore';
import type { CallNoticeInput } from './callNoticeTypes';
import { reduceCallNotices } from './reduceCallNotices';

type Params = {
  readonly input: CallNoticeInput;
};

export const applyCallNotice = ({ input }: Params): void => {
  const { notices } = useCallNoticeStore.getState();
  const next = reduceCallNotices({ notices, input });
  const isSame = next.length === notices.length && next.every((item, at) => item === notices[at]);
  if (!isSame) {
    useCallNoticeStore.setState({ notices: next });
  }
};
