import type { SessionId } from '@goodboy/types';

type Payload = Readonly<Record<string, unknown>>;

export type OpenLinkDetail = {
  readonly url: string;
  readonly sessionId?: SessionId | null;
  readonly place?: 'outside';
  readonly hasMetaKey?: boolean;
  readonly hasCtrlKey?: boolean;
};

export type OpenFolderDetail = {
  readonly path: string;
};

export type WindowEventDetails = {
  readonly 'goodboy:new-session': undefined;
  readonly 'goodboy:import-session': undefined;
  readonly 'goodboy:reveal-chat': Payload | undefined;
  readonly 'goodboy:open-workspace-switcher': undefined;
  readonly 'goodboy:open-command-palette': undefined;
  readonly 'goodboy:toggle-update-card': undefined;
  readonly 'goodboy:open-link': OpenLinkDetail;
  readonly 'goodboy:open-folder': OpenFolderDetail;
  readonly 'goodboy:open-report-sheet': Payload | undefined;
  readonly 'goodboy:reload-app': undefined;
  readonly 'goodboy:open-notifications': undefined;
  readonly 'goodboy:open-plan-studio': Payload;
  readonly 'goodboy:open-start-run': Payload | undefined;
  readonly 'goodboy:edit-session-spend-limit': Payload;
  readonly 'goodboy:toggle-step-routing': Payload;
  readonly 'goodboy:open-model-picker': undefined;
  readonly 'goodboy:open-effort-picker': undefined;
  readonly 'goodboy:open-permission-picker': undefined;
  readonly 'goodboy:open-run-menu': undefined;
  readonly 'goodboy:workflow-step-started': Payload;
  readonly 'goodboy:script-ended': Payload;
  readonly 'goodboy:onboarding-progress': undefined;
  readonly 'goodboy:open-onboarding-wizard': Payload | undefined;
  readonly 'goodboy:needs-you-feedback': Payload;
};

export type WindowEventName = keyof WindowEventDetails;
