import type { AppState } from '../../store/types';
import { isSameDockLayout } from '../../store/slices/drawer/isSameDockLayout';
import { EMPTY_DRAWER_GRID } from '../../store/slices/drawer/state';

type Page = Pick<
  AppState,
  | 'currentSessionId'
  | 'appStudio'
  | 'openBoardWorkspaceId'
  | 'shellStageMaximized'
  | 'maximizedDock'
  | 'drawerGrid'
>;

type ChangeParams = {
  readonly state: Page;
  readonly before: Page;
};

type KeyParams = {
  readonly key: string;
};

let held: ReadonlySet<string> = new Set();

const isPageChanged = ({ state, before }: ChangeParams): boolean =>
  state.currentSessionId !== before.currentSessionId ||
  state.appStudio !== before.appStudio ||
  state.openBoardWorkspaceId !== before.openBoardWorkspaceId ||
  state.shellStageMaximized !== before.shellStageMaximized ||
  state.maximizedDock !== before.maximizedDock;

export const toolHold = {
  note: ({ state, before }: ChangeParams): void => {
    const first = before.drawerGrid ?? EMPTY_DRAWER_GRID;
    if (isPageChanged({ state, before })) {
      held = new Set([
        ...first.columns.flat().map((panel) => panel.kind),
        ...(first.stage?.keys ?? []),
      ]);
      return;
    }
    if (!isSameDockLayout({ first, second: state.drawerGrid ?? EMPTY_DRAWER_GRID })) {
      held = new Set();
    }
  },
  hold: ({ key }: KeyParams): void => {
    held = new Set([key]);
  },
  isHeld: ({ key }: KeyParams): boolean => held.has(key),
};
