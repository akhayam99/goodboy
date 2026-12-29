import { openDestination } from '../../../shared/navigation/openDestination';
import { readableMailsOf } from '../../mail/view/readableMailsOf';
import { mailFactLineOf } from '../../mail/work/mailFactLineOf';
import { areWordsSaid } from '../areWordsSaid';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { mailRowOf } from './mailRowOf';

type DraftArgs = {
  readonly mail: string;
  readonly goal: string;
};

const MAX_NAME = 60;
const GONE = "That mail isn't in the list anymore.";
const NO_WORKSPACE = 'Open a workspace first.';

export const MAIL_DRAFT_REPLY: AnyVoiceCommand = commandFromStoreWrite<DraftArgs>({
  command: {
    id: 'mail.draftReply',
    area: 'mail',
    page: 'anywhere',
    args: { mail: { kind: 'mail' }, goal: { kind: 'text' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['rispondi alla mail che va bene venerdì', 'scrivi una bozza di risposta a Dana'],
      en: ['reply to the mail that Friday works', 'draft a reply to Dana'],
      es: ['responde al correo que el viernes va bien'],
      fr: ['réponds au mail que vendredi convient'],
      de: ['antworte auf die Mail, dass Freitag passt'],
    },
    pre: ({ args, state }) => {
      if (args.goal.trim() === '') {
        return { reason: 'Say what the reply should say.' };
      }
      const found = mailRowOf({ state, rowHash: args.mail });
      if (found === null) {
        return { reason: GONE };
      }
      if (found.imitation !== null) {
        return { reason: `That mail only pretends to be from ${found.imitation.of}.` };
      }
      if (found.place === 'done' || found.place === 'later') {
        return { reason: 'That mail is done or set for later. Answer it from your mail app.' };
      }
      return readableMailsOf({ mails: found.row.mails, sealed: state.mailSealed }).length === 0
        ? { reason: 'That mail may hold a code, so no agent reads it.' }
        : null;
    },
    isSaid: ({ args, said }) => areWordsSaid({ text: args.goal, said }),
    describe: ({ args, state }) => {
      const sender = mailRowOf({ state, rowHash: args.mail })?.row.sender;
      const name = mailFactLineOf({ text: sender?.name ?? '', max: MAX_NAME });
      return `Open a draft reply to ${name === '' ? (sender?.address ?? 'the mail') : name}`;
    },
    quote: ({ args }) => args.goal.trim(),
    run: async ({ args, env }) => {
      const state = env.getState();
      const { currentWorkspaceId: workspaceId } = state;
      if (workspaceId === null) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      if (mailRowOf({ state, rowHash: args.mail }) === null) {
        return { isOk: false, reason: GONE };
      }
      state.askMailDraft({ workspaceId, rowHash: args.mail, goal: args.goal.trim() });
      openDestination({ id: 'mail' });
      return { isOk: true, touched: [] };
    },
  },
});
