import type { ChatId, MeetingId, SessionId } from '@goodboy/types';
import type { TerminalTabId } from '../../../shared/types/terminal';
import type { ImpactScope } from '../../../features/impact/lib';
import type { InboxKind, InboxProvider } from '../../../features/inbox/types';
import type { SettingsFocus } from '../../../features/settings/settingsFocus';
import type { ConnectionsFocus } from '../../../features/connections/connectionsFocus';
import type { MonitoringTarget } from '../../../features/monitoring/monitoringTarget';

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
  | { readonly kind: 'workflow' }
  | { readonly kind: 'inbox'; readonly focus: InboxStudioFocus | null }
  | { readonly kind: 'impact'; readonly scope: ImpactScope | null }
  | { readonly kind: 'changelog' }
  | { readonly kind: 'notifications' }
  | { readonly kind: 'connections'; readonly focus?: ConnectionsFocus | null }
  | { readonly kind: 'monitoring'; readonly target?: MonitoringTarget | null }
  | { readonly kind: 'chat'; readonly chatId: ChatId | null }
  | { readonly kind: 'calendar' }
  | { readonly kind: 'yourList' }
  | { readonly kind: 'calendarMeeting'; readonly meetingId?: MeetingId | null }
  | {
      readonly kind: 'browser';
      readonly sessionId: SessionId | null;
      readonly tabId: string | null;
    }
  | {
      readonly kind: 'terminal';
      readonly terminalId: TerminalTabId | null;
      readonly sessionId: SessionId | null;
      readonly worktree?: string | null;
    };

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
    case 'workflow':
      return 'workflows';
    case 'chat':
      return joined(['chat', studio.chatId]);
    case 'terminal':
      return joined(['terminal', studio.sessionId, studio.terminalId]);
    case 'browser':
      return joined(['browser', studio.sessionId, studio.tabId]);
    case 'addWorkspace':
      return 'add-workspace';
    case 'monitoring':
      return joined([
        'monitoring',
        studio.target?.workspaceId,
        studio.target?.projectId,
        studio.target?.branch,
      ]);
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
    case 'calendar':
    case 'yourList':
      return studio.kind;
    case 'calendarMeeting':
      return joined(['calendarMeeting', studio.meetingId]);
    default: {
      const unreachable: never = studio;
      return unreachable;
    }
  }
};
