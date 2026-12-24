import { hostOf } from '../../browser/hostOf';

type LabelParams = {
  readonly site: string;
  readonly hasTab: boolean;
  readonly isRestarted: boolean;
};

export const RESTARTED = 'Goodboy restarted';
export const WAITING_SIGN_IN = 'Waiting for you to sign in';
export const ACT_NOTE = 'It can click and type on this site. It asks before it sends or deletes.';

export const browserStartLabelOf = ({ site, hasTab, isRestarted }: LabelParams): string => {
  const host = hostOf({ url: site });
  if (hasTab) {
    return `Use the ${host} tab`;
  }
  return isRestarted ? `Open ${host} again` : `Open ${host}`;
};
