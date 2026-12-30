import { slackUnsureOf } from '../../../features/integrations/slack/slackUnsureOf';
import type { SliceDeps } from '../../slice-types';
import { putTeamReply } from './putTeamReply';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { WriteTeamReplyParams } from './types';

export const writeTeamReply = ({ set, get }: SliceDeps) => {
  return ({ text, ...thread }: WriteTeamReplyParams): void => {
    const key = teamThreadKeyOf(thread);
    const known = get().teamReplies[key];
    if (known?.step === 'sending') {
      return;
    }
    if (text === null) {
      putTeamReply({ set, key, reply: null });
      return;
    }
    const isOwn = known === undefined || known.text === '';
    const draft = isOwn ? null : known.draft;
    if (known?.step === 'unsure') {
      putTeamReply({
        set,
        key,
        reply: { ...known, text, draft, refusal: slackUnsureOf({ error: null }) },
      });
      return;
    }
    const isGone = text === '' && (draft === null || draft.before === null);
    putTeamReply({
      set,
      key,
      reply: isGone ? null : { text, step: 'writing', refusal: null, sinceTs: null, draft },
    });
  };
};
