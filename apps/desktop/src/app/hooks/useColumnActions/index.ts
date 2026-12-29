import { useMemo } from 'react';
import type { ColumnActions } from '../../components/ShellLeft/columnDoors';
import { openDestination } from '../../../shared/navigation/openDestination';
import { openHome } from '../../../shared/navigation/openHome';

type Params = Omit<
  ColumnActions,
  'openConnections' | 'openCalendar' | 'openMail' | 'openTeam' | 'openWorkspacePage' | 'openHome'
>;

const openConnections = (): void => openDestination({ id: 'connections' });

const openMail = (): void => openDestination({ id: 'mail' });

const openTeam = (): void => openDestination({ id: 'team' });

const openCalendar = (): void => openDestination({ id: 'calendar' });

const openWorkspacePage = (): void => openDestination({ id: 'workspacePage' });

export const useColumnActions = ({
  openBoard,
  openInbox,
  openChat,
  openNewChat,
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
      openMail,
      openTeam,
      openCalendar,
      openWorkspacePage,
      openConnections,
      openSettings,
      openChangelog,
    }),
    [openBoard, openInbox, openChat, openNewChat, openSettings, openChangelog],
  );
