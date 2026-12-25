import type { ColumnActions } from '../../ShellLeft/columnDoors';

const noop = () => undefined;

export const SCENE_COLUMN_ACTIONS: ColumnActions = {
  openHome: noop,
  openBoard: noop,
  openInbox: noop,
  openChat: noop,
  openNewChat: noop,
  openConnections: noop,
  openMail: noop,
  openCalendar: noop,
  openWorkspacePage: noop,
  openImpact: noop,
  openSettings: noop,
  openChangelog: noop,
};
