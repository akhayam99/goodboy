import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { SETTING_PROFILE_NAME } from '../../settings/settings';
import { mailContextOf } from '../inbox/mailContextOf';
import { mailOpenLinksOf } from '../inbox/mailOpenLinksOf';
import { mailOpenWorkOf } from '../inbox/mailOpenWorkOf';
import { mailProjectsOf } from '../inbox/mailProjectsOf';
import { trustedHostMailsOf } from '../inbox/trustedHostMailsOf';
import { imitatedMailsOf } from '../view/imitatedMailsOf';
import { mailViewOf } from '../view/mailViewOf';
import type { MailView } from '../view/mailViewTypes';
import { sealedMailViewOf } from '../view/sealedMailViewOf';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly now: number;
};

export const mailViewNowOf = async ({
  state,
  workspaceId,
  now,
}: Params): Promise<MailView | null> => {
  const list = state.mailInboxes[workspaceId]?.list ?? null;
  if (list === null) {
    return null;
  }
  const projects = state.projects.filter((project) => project.workspaceId === workspaceId);
  const messages = trustedHostMailsOf({ messages: list.items, projects });
  const view = await mailViewOf({
    messages,
    context: mailContextOf({
      accounts: state.mailAccounts ?? [],
      profileName: state.settings[SETTING_PROFILE_NAME] ?? '',
      messages,
      projects: mailProjectsOf({ projects }).map(({ repo }) => repo),
      openWork: mailOpenWorkOf({ links: mailOpenLinksOf({ state, workspaceId }) }),
    }),
    marks: state.mailMarks,
    hides: state.mailHides,
    now,
    imitated: imitatedMailsOf({ messages }),
  });
  return sealedMailViewOf({ view, sealed: state.mailSealed });
};
