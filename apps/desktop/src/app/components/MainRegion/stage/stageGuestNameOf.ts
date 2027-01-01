import type { Session } from '@goodboy/types';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { stageGuestKeyOf } from '../../../../store/slices/shellStage/stageGuestKeyOf';
import { dockToolLabelOf } from '../../../../features/session/toolPlaces/dockToolLabelOf';

type Params = {
  readonly id: string;
  readonly session: Pick<Session, 'goal'> | undefined;
};

export const stageGuestNameOf = ({ id, session }: Params): string => {
  if (session !== undefined) {
    return sessionTitle({ session });
  }
  return stageGuestKeyOf({ key: id }) ? dockToolLabelOf({ key: id }) : 'the session';
};
