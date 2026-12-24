import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserPaneModel } from '../../types';

export type StripTab = {
  readonly tab: BrowserTab;
  readonly label: string;
  readonly isPin: boolean;
  readonly isAsleep: boolean;
  readonly isClosed: boolean;
  readonly turnText: string | null;
  readonly isShown: boolean;
  readonly fromLabel: string | null;
  readonly onSelect: () => void;
  readonly onClose?: () => void;
};

export type StripGroup = {
  readonly key: string;
  readonly label: string | null;
  readonly isPins: boolean;
  readonly tabs: ReadonlyArray<StripTab>;
};

type Params = {
  readonly model: BrowserPaneModel;
};

export const browserStripGroupsOf = ({ model }: Params): ReadonlyArray<StripGroup> => {
  const shownId = model.shown?.tab.id ?? null;
  const pins = model.pins.map((pin): StripTab => ({
    tab: pin,
    label: model.titleOf({ tab: pin }),
    isPin: true,
    isAsleep: model.isAsleep({ tab: pin }),
    isClosed: model.isClosed({ tab: pin }),
    turnText: model.lends.turnTextOf({ tab: pin }),
    isShown: pin.id === shownId,
    fromLabel: null,
    onSelect: () => model.select({ tab: pin }),
  }));
  const tabs = model.tabs.map((tab): StripTab => ({
    tab,
    label: model.titleOf({ tab }),
    isPin: false,
    isAsleep: model.isAsleep({ tab }),
    isClosed: model.isClosed({ tab }),
    turnText: model.lends.turnTextOf({ tab }),
    isShown: tab.id === shownId,
    fromLabel: null,
    onSelect: () => model.select({ tab }),
    onClose: () => model.close({ tab }),
  }));
  const visited = model.visit === null || model.shown === null ? [] : [model.shown.tab];
  const visitedItems = visited.map((tab): StripTab => ({
    tab,
    label: model.titleOf({ tab }),
    isPin: false,
    isAsleep: model.isAsleep({ tab }),
    isClosed: model.isClosed({ tab }),
    turnText: model.lends.turnTextOf({ tab }),
    isShown: true,
    fromLabel: model.visit?.ownerTitle ?? null,
    onSelect: () => undefined,
    onClose: () => model.close({ tab }),
  }));
  const pinLabel = model.projectName === null ? null : `Pinned · ${model.projectName}`;
  return [
    ...(pins.length > 0 ? [{ key: 'pins', label: pinLabel, isPins: true, tabs: pins }] : []),
    { key: 'session', label: null, isPins: false, tabs: [...tabs, ...visitedItems] },
  ];
};
