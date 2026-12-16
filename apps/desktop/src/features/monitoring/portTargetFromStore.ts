import type { PortActionTarget } from '../actions/types';
import type { AppStore } from '../../store/store';
import { itemTargetOf } from './itemTargetOf';
import { portItemsOf } from './portItemsOf';

type Params = {
  readonly state: AppStore;
  readonly port: number;
};

export const portTargetFromStore = ({ state, port }: Params): PortActionTarget | null => {
  const pinned = state.monitorPinned.find((candidate) => candidate.port === port) ?? null;
  const item = portItemsOf({ state }).find((candidate) =>
    candidate.ports.some((row) => row.port === port),
  );
  if (item === undefined) {
    return pinned === null
      ? null
      : { kind: 'port', facts: { port, layer: 'pinned', description: pinned.description } };
  }
  const listed = itemTargetOf({ item });
  return {
    kind: 'port',
    facts: {
      ...listed.facts,
      port,
      ...(pinned === null ? {} : { layer: 'pinned', description: pinned.description }),
    },
  };
};
