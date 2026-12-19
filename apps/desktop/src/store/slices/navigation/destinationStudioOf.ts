import type { PageDestinationId } from '../../../shared/navigation/destinations';
import { selectChatDoor, type DoorState } from '../chat-last-open/selectChatDoor';
import { WORKFLOWS_PAGE_SECTION } from '../../../features/settings/workflowsPage';
import type { StudioPlace } from './studio';

type Params = {
  readonly id: PageDestinationId;
  readonly state: DoorState;
};

export const destinationStudioOf = ({ id, state }: Params): StudioPlace => {
  switch (id) {
    case 'inbox':
      return { kind: 'inbox', focus: null };
    case 'workflows':
      return {
        kind: 'settings',
        focus: { scope: 'workspace', section: WORKFLOWS_PAGE_SECTION },
      };
    case 'chat':
      return { kind: 'chat', chatId: selectChatDoor({ state }) };
    case 'calendar':
      return { kind: 'calendar' };
    case 'workspacePage':
      return { kind: 'workspace', tab: null, section: null };
    case 'voice':
      return { kind: 'voice' };
    case 'yourList':
      return { kind: 'yourList' };
    case 'connections':
      return { kind: 'connections' };
    case 'impact':
      return { kind: 'impact', scope: null };
    case 'notifications':
      return { kind: 'notifications' };
    case 'settings':
      return { kind: 'settings', focus: { scope: 'home' } };
    case 'guide':
      return { kind: 'guide' };
    case 'whatsNew':
      return { kind: 'changelog' };
    default: {
      const unreachable: never = id;
      return unreachable;
    }
  }
};
