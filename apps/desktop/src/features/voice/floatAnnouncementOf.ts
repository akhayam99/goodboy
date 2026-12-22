import type { PillView } from './pillViewOf';
import { unloadedTextOf } from './unloadedTextOf';

type Params = {
  readonly view: PillView;
};

export const floatAnnouncementOf = ({ view }: Params): string => {
  if (view.kind === 'listening') {
    return 'Listening';
  }
  if (view.kind === 'dictating') {
    return `Dictating into ${view.name}`;
  }
  if (view.kind === 'working') {
    return 'Working';
  }
  if (view.kind === 'unloaded') {
    return unloadedTextOf({ said: view.said });
  }
  return '';
};
