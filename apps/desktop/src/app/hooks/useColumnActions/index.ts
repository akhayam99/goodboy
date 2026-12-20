import { useMemo } from 'react';
import type { ColumnActions } from '../../components/ShellLeft/columnDoors';
import { openDestination } from '../../../shared/navigation/openDestination';
import { openHome } from '../../../shared/navigation/openHome';

type Params = Omit<
  ColumnActions,
  'openConnections' | 'openCalendar' | 'openWorkspacePage' | 'openHome'
>;

const openConnections = (): void => openDestination({ id: 'connections' });

const openCalendar = (): void => openDestination({ id: 'calendar' });

const openWorkspacePage = (): void => openDestination({ id: 'workspacePage' });

export const useColumnActions = ({
  openBoard,
  openInbox,
  openChat,
  openNewChat,
  openImpact,
  openSettings,
  openChangelog,
}: Params): ColumnActions =>
  useMemo(
    () => ({
      openHome,
      openBoard,
      openInbox,
      openChat,
      openNewChat,
      openCalendar,
      openWorkspacePage,
      openConnections,
      openImpact,
      openSettings,
      openChangelog,
    }),
    [openBoard, openInbox, openChat, openNewChat, openImpact, openSettings, openChangelog],
  );
