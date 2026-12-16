import { portItemsOf } from '../../../monitoring/portItemsOf';
import type { AppStore } from '../../../../store/store';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const portEntries = ({ state }: Params): ReadonlyArray<IndexEntry> => {
  const listed = portItemsOf({ state }).flatMap((item) =>
    item.ports.map((row): IndexEntry => ({
      value: row.port,
      label: String(row.port),
      secondary: [item.name, row.label ?? ''].filter((text) => text.length > 0),
      detail: item.name,
      sessionId: null,
      projectId: row.projectId,
      activityAt: item.startedAt ?? 0,
    })),
  );
  const seen = new Set(listed.map((entry) => entry.value));
  const pinned = state.monitorPinned
    .filter((pin) => !seen.has(pin.port))
    .map((pin): IndexEntry => ({
      value: pin.port,
      label: String(pin.port),
      secondary: pin.description === '' ? [] : [pin.description],
      detail: pin.description === '' ? null : pin.description,
      sessionId: null,
      projectId: null,
      activityAt: 0,
      isLive: false,
    }));
  return [...listed, ...pinned];
};
