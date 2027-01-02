import { stageGuestKeyOf } from '../../../../store/slices/shellStage/stageGuestKeyOf';
import { dockToolLabelOf } from '../../../../features/session/toolPlaces/dockToolLabelOf';

type Params = {
  readonly id: string;
  readonly title: string | null;
};

export const stageGuestNameOf = ({ id, title }: Params): string => {
  if (title !== null) {
    return title;
  }
  return stageGuestKeyOf({ key: id }) ? dockToolLabelOf({ key: id }) : 'the session';
};
