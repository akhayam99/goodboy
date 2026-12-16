import { isBranchlessSession } from '../../../shared/utils/isBranchlessSession';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';
import { goToLens } from '../../session/goToLens';
import { openLens } from '../../session/openLens';
import { isLensReachable } from '../../session/isLensReachable';
import { openToolPane } from '../../session/panes/openToolPane';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { LENS_CHOICES } from './sessionLensChoices';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

type LensArgs = SessionArg & {
  readonly lens: string;
};

type ChoiceParams = {
  readonly choice: string;
};

type ReasonParams = {
  readonly state: AppStore;
  readonly args: LensArgs;
};

const UNAVAILABLE = "That tab isn't available.";
const BRANCH_LENSES: ReadonlySet<string> = new Set(['review', 'pr']);

const lensOf = ({ choice }: ChoiceParams) =>
  LENS_CHOICES.find((candidate) => candidate.choice === choice);

const refusalOf = ({ state, args }: ReasonParams): string | null => {
  const found = lensOf({ choice: args.lens });
  if (found === undefined) {
    return UNAVAILABLE;
  }
  if (sessionById(state.sessions, args.session) === undefined) {
    return "That session isn't available.";
  }
  if (found.hasNoKey || isLensReachable({ state, sessionId: args.session, lens: found.lens })) {
    return null;
  }
  const isBranchless = isBranchlessSession({ branch: state.sessionBranches[args.session] });
  return isBranchless && found.lens !== null && BRANCH_LENSES.has(found.lens)
    ? 'This session has no branch yet.'
    : UNAVAILABLE;
};

export const SESSION_LENS: AnyVoiceCommand = commandFromStoreWrite<LensArgs>({
  command: {
    id: 'session.lens',
    area: 'navigation',
    page: 'anywhere',
    args: {
      session: { kind: 'session' },
      lens: { kind: 'choice', choices: LENS_CHOICES.map(({ choice }) => choice) },
    },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: [
        'apri la scheda review',
        'vai alla review',
        'vai al contesto',
        'esplora i file',
        'mostrami cosa sta girando',
      ],
      en: [
        'open the review tab',
        'go to the review',
        'go to the context tab',
        'explore the files',
        "show what's running",
      ],
    },
    pre: ({ args, state }) => {
      const reason = refusalOf({ state, args });
      return reason === null ? null : { reason };
    },
    describe: ({ args, state }) =>
      `Open ${lensOf({ choice: args.lens })?.label ?? 'a tab'} of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const reason = refusalOf({ state, args });
      const found = lensOf({ choice: args.lens });
      if (reason !== null || found === undefined) {
        return { isOk: false, reason: reason ?? UNAVAILABLE };
      }
      if (found.hasNoKey) {
        openLens({ sessionId: args.session, lens: found.lens });
        return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
      }
      if (found.pane !== null) {
        openToolPane({ sessionId: args.session, pane: found.pane });
        return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
      }
      return goToLens({ state, sessionId: args.session, kind: found.lens })
        ? { isOk: true, touched: [{ kind: 'session', id: args.session }] }
        : { isOk: false, reason: UNAVAILABLE };
    },
  },
});
