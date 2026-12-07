import type { ComponentType } from 'react';
import { InboxScene } from '../InboxScene';
import { NotificationsScene } from '../audit/NotificationsScene';

export const U24_RAILS_SCENES: Readonly<Record<string, ComponentType>> = {
  'tasks-rail': () => <InboxScene isDrawerClosed />,
  'notifications-rail': () => <NotificationsScene openLabels={['Open all']} />,
};
