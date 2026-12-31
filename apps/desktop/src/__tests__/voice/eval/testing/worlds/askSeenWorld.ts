import { tsAt } from '../../../../../features/team/rows/testing/teamFixtures';
import type { EvalCase } from '../../voiceEvalTypes';
import type { evalFixture } from '../evalWorld';
import { leadViewsOf } from '../leadViewsOf';
import type { CaseWorld } from './caseWorld';
import { threadSeenWorld } from './threadSeenWorld';
import { workMails } from './workMails';

type Params = {
  readonly fx: ReturnType<typeof evalFixture>;
  readonly evalCase: EvalCase;
};

const CASE_PREFIX = /^(?:asks|looks)-/;
const MAIL_PREFIX = 'asks-mail-';
const NOTHING_PREFIX = /^(?:asks|looks)-nothing-/;
const PLAIN_PREFIX = 'asks-plain-';
const ON_SCREEN = { channelId: 'C1', threadTs: tsAt({ at: 100 }) };
const MAIL_HASH = 'mail-dana';

export const askSeenWorld = ({ fx, evalCase }: Params): CaseWorld | null => {
  const { id } = evalCase;
  if (!CASE_PREFIX.test(id)) {
    return null;
  }
  const workspaceId = fx.workspace.id;
  if (id.startsWith(MAIL_PREFIX)) {
    const mails = workMails({ fx, evalCase, commandId: 'mail.draftReply' });
    return mails === null
      ? null
      : {
          ...mails,
          state: {
            ...mails.state,
            mailOnScreen: { [workspaceId]: MAIL_HASH },
            appStudio: { kind: 'mail' },
          },
        };
  }
  const threads = threadSeenWorld({
    fx,
    evalCase: {
      ...evalCase,
      id: id.startsWith(PLAIN_PREFIX) ? 'threads-named-' : 'threads-found-',
    },
  });
  if (threads === null || NOTHING_PREFIX.test(id)) {
    return threads;
  }
  return {
    ...threads,
    state: {
      ...threads.state,
      autoTreeViews: leadViewsOf({ fx }),
      teamOnScreen: { [workspaceId]: ON_SCREEN },
      appStudio: { kind: 'team', thread: ON_SCREEN },
    },
  };
};
