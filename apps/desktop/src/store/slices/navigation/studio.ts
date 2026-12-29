import type { ChatId, MeetingId, SessionId, TeamThreadKey } from '@goodboy/types';
import type { ImpactScope } from '../../../features/impact/lib';
import type { InboxKind, InboxProvider } from '../../../features/inbox/types';
import type { SettingsFlow, SettingsFocus } from '../../../features/settings/settingsFocus';
import type { ConnectionsFocus } from '../../../features/connections/connectionsFocus';
import type { WorkspaceTab } from '../../../features/workspace/workspaceTab';

export type InboxStudioFocus = {
  readonly provider: InboxProvider | null;
  readonly kind: InboxKind | null;
  readonly recordKey: string | null;
  readonly sessionId: SessionId | null;
};

export type StudioPlace =
  | { readonly kind: 'settings'; readonly focus: SettingsFocus }
  | { readonly kind: 'guide' }
  | { readonly kind: 'addWorkspace' }
  | { readonly kind: 'inbox'; readonly focus: InboxStudioFocus | null }
  | { readonly kind: 'impact'; readonly scope: ImpactScope | null }
  | { readonly kind: 'changelog' }
  | { readonly kind: 'notifications' }
  | { readonly kind: 'connections'; readonly focus?: ConnectionsFocus | null }
  | { readonly kind: 'chat'; readonly chatId: ChatId | null }
  | { readonly kind: 'mail' }
  | { readonly kind: 'team'; readonly thread?: TeamThreadKey | null }
  | { readonly kind: 'calendar' }
  | {
      readonly kind: 'workspace';
      readonly tab: WorkspaceTab | null;
      readonly section?: string | null;
      readonly row?: string | null;
      readonly flow?: SettingsFlow | null;
    }
  | { readonly kind: 'calendarMeeting'; readonly meetingId?: MeetingId | null };

export type StudioKind = StudioPlace['kind'];

type KeyParams = {
  readonly studio: StudioPlace;
};

const joined = (parts: ReadonlyArray<string | null | undefined>): string =>
  parts.filter((part): part is string => part != null && part !== '').join('/');

export const studioKey = ({ studio }: KeyParams): string => {
  switch (studio.kind) {
    case 'settings':
      return joined(['settings', studio.focus.scope, studio.focus.section]);
    case 'inbox':
      return joined(['inbox', studio.focus?.provider, studio.focus?.recordKey]);
    case 'impact':
      return joined(['impact', studio.scope?.kind]);
    case 'workspace':
      return joined(['workspace', studio.tab, studio.section]);
    case 'chat':
      return joined(['chat', studio.chatId]);
    case 'addWorkspace':
      return 'add-workspace';
    case 'connections':
      return joined([
        'connections',
        studio.focus?.kind,
        studio.focus?.kind === 'tool' ? studio.focus.tool : undefined,
        studio.focus?.kind === 'provider' ? studio.focus.provider : undefined,
      ]);
    case 'guide':
    case 'changelog':
    case 'notifications':
    case 'mail':
    case 'calendar':
      return studio.kind;
    case 'team':
      return joined(['team', studio.thread?.channelId, studio.thread?.threadTs]);
    case 'calendarMeeting':
      return joined(['calendarMeeting', studio.meetingId]);
    default: {
      const unreachable: never = studio;
      return unreachable;
    }
  }
};
