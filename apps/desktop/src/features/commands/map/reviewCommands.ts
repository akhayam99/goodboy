import { brandId, type SessionId } from '@goodboy/types';
import { REVIEW_KIND } from '../../actions/kinds/review';
import { WRITE_REVIEW_KIND } from '../../actions/kinds/writeReview';
import type { AppStore } from '../../../store/store';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { REVIEW_COMMENT_COMMANDS } from './reviewCommentCommands';
import { reviewStep } from './reviewStep';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';
import { withSeenGuard } from './withSeenGuard';

const SESSION_ONLY = { session: { kind: 'session', isScreenDefault: true } } as const;

const REVIEW_PUSH = withSeenGuard({
  command: commandFromAction<SessionArg>({
    actions: REVIEW_KIND.actions,
    actionId: 'review.push',
    area: 'reviews',
    page: 'anywhere',
    args: SESSION_ONLY,
    effect: 'host',
    undo: 'none',
    unchanged: 'The replies were not pushed.',
    keptNoun: 'push',
    phrases: {
      it: ['pusha le risposte della review', 'manda le risposte ai commenti'],
      en: ['push the review replies', 'send the replies to the comments'],
      es: ['envía las respuestas de la review'],
      fr: ['envoie les réponses de la review'],
      de: ['sende die antworten der review'],
    },
    target: ({ args }) => ({ kind: 'review', sessionId: args.session }),
    describe: ({ args, state }) =>
      `Push the accepted review replies of ${sessionLabelOf({ state, sessionId: args.session })}`,
    touched: ({ args }) => [{ kind: 'session', id: args.session }],
  }),
  seenOf: ({ args, state }) => {
    const session = args['session'];
    if (typeof session !== 'string') {
      return null;
    }
    const facts = REVIEW_KIND.facts({
      state,
      target: { kind: 'review', sessionId: brandId<SessionId>({ value: session }) },
    });
    return facts === null ? null : `${facts.accepted}:${facts.failed}`;
  },
  changed: 'The replies to push changed since you saw them. Say it again.',
});

const REVIEW_POST_NOTES = commandFromAction<SessionArg>({
  actions: REVIEW_KIND.actions,
  actionId: 'review.postNotes',
  area: 'reviews',
  page: 'anywhere',
  args: SESSION_ONLY,
  effect: 'write',
  undo: 'none',
  phrases: {
    it: ['sposta le note nella review', 'metti le note nella review della pull request'],
    en: ['move the notes into the review', 'put the notes in the pull request review'],
  },
  target: ({ args }) => ({ kind: 'review', sessionId: args.session }),
  describe: ({ args, state }) =>
    `Move the open notes of ${sessionLabelOf({ state, sessionId: args.session })} into the review`,
  touched: ({ args }) => [{ kind: 'session', id: args.session }],
});

type SeenParams = {
  readonly args: ResolvedArgs;
  readonly state: AppStore;
};

const writeReviewSeenOf = ({ args, state }: SeenParams): string | null => {
  const session = args['session'];
  if (typeof session !== 'string') {
    return null;
  }
  const facts = WRITE_REVIEW_KIND.facts({
    state,
    target: {
      kind: 'writeReview',
      sessionId: brandId<SessionId>({ value: session }),
      draftId: null,
    },
  });
  return facts === null ? null : `${facts.verdict}:${facts.drafts}:${String(facts.hasSummary)}`;
};

const WRITE_REVIEW_SUBMIT = withSeenGuard({
  command: commandFromAction<SessionArg>({
    actions: WRITE_REVIEW_KIND.actions,
    actionId: 'writeReview.submit',
    area: 'reviews',
    page: 'anywhere',
    args: SESSION_ONLY,
    effect: 'host',
    undo: 'none',
    unchanged: 'The review was not sent.',
    keptNoun: 'review',
    phrases: {
      it: ['invia la review', 'manda la mia review'],
      en: ['submit the review', 'send my review'],
      es: ['envía la revisión'],
      fr: ['envoie la revue'],
      de: ['sende das review ab'],
    },
    target: ({ args }) => ({ kind: 'writeReview', sessionId: args.session, draftId: null }),
    describe: ({ args, state }) =>
      `Submit your review on ${sessionLabelOf({ state, sessionId: args.session })}`,
    touched: ({ args }) => [{ kind: 'session', id: args.session }],
  }),
  seenOf: writeReviewSeenOf,
  changed: 'The review changed since you saw it. Say it again.',
});

const WRITE_REVIEW_DISCARD = withSeenGuard({
  command: commandFromAction<SessionArg>({
    actions: WRITE_REVIEW_KIND.actions,
    actionId: 'writeReview.discard',
    area: 'reviews',
    page: 'anywhere',
    args: SESSION_ONLY,
    effect: 'delete',
    undo: 'none',
    unchanged: 'The review is still there.',
    keptNoun: 'review',
    phrases: {
      it: ['butta via la review', 'scarta la review'],
      en: ['discard the review', 'throw away my review'],
    },
    target: ({ args }) => ({ kind: 'writeReview', sessionId: args.session, draftId: null }),
    describe: ({ args, state }) =>
      `Discard your unsent review on ${sessionLabelOf({ state, sessionId: args.session })}`,
    touched: ({ args }) => [{ kind: 'session', id: args.session }],
  }),
  seenOf: writeReviewSeenOf,
  changed: 'The review changed since you saw it. Say it again.',
});

export const REVIEW_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  REVIEW_PUSH,
  REVIEW_POST_NOTES,
  WRITE_REVIEW_SUBMIT,
  WRITE_REVIEW_DISCARD,
  reviewStep({
    id: 'review.next',
    delta: 1,
    verb: 'Open the next review comment',
    phrases: {
      it: ['prossimo commento', 'apri il commento successivo'],
      en: ['next comment', 'open the next comment'],
      es: ['siguiente comentario'],
      fr: ['commentaire suivant'],
      de: ['nächster kommentar'],
    },
  }),
  reviewStep({
    id: 'review.previous',
    delta: -1,
    verb: 'Open the previous review comment',
    phrases: {
      it: ['commento precedente', 'apri il commento precedente'],
      en: ['previous comment', 'open the previous comment'],
      es: ['comentario anterior'],
      fr: ['commentaire précédent'],
      de: ['vorheriger kommentar'],
    },
  }),
  ...REVIEW_COMMENT_COMMANDS,
];
