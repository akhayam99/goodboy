import { formatError } from '@goodboy/ui';
import { SESSION_BRIEF_LINE } from '../../meetings/copy/sessionBriefLine';
import { openReportActions } from '../../meetings/report/openReportActions';
import type { AppStore } from '../../../store/store';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type ReportActionArg = {
  readonly action: string;
};

type Params = {
  readonly id: 'reportAction.addTodo' | 'reportAction.startSession';
  readonly verb: string;
  readonly risk: CommandRisk;
  readonly phrases: CommandPhrases;
};

type FindParams = {
  readonly state: AppStore;
  readonly key: string;
};

const GONE = 'That meeting action is not on the open report any more.';

const NO_WORKSPACE = 'Open a workspace first, then say it again.';

const findAction = ({ state, key }: FindParams) =>
  openReportActions({ state }).find((candidate) => candidate.key === key) ?? null;

const reportActionCommand = ({ id, verb, risk, phrases }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<ReportActionArg>({
    command: {
      id,
      area: 'meetings',
      page: 'anywhere',
      args: { action: { kind: 'reportAction' } },
      effect: 'write',
      risk,
      undo: 'none',
      phrases,
      pre: ({ args, state }) => {
        if (findAction({ state, key: args.action }) === null) {
          return { reason: GONE };
        }
        return state.currentWorkspaceId === null ? { reason: NO_WORKSPACE } : null;
      },
      ...(risk === 'confirm'
        ? {
            verb: 'Create session',
            confirmNow: ({ args, state }) => {
              const found = findAction({ state, key: args.action });
              return found === null
                ? null
                : { text: `${found.action.text}\n${SESSION_BRIEF_LINE}`, verb: 'Create session' };
            },
          }
        : {}),
      describe: ({ args, state }) => {
        const found = findAction({ state, key: args.action });
        return found === null ? verb : `${verb}: ${found.action.text}`;
      },
      run: async ({ args, env }) => {
        const state = env.getState();
        const found = findAction({ state, key: args.action });
        const workspaceId = state.currentWorkspaceId;
        if (found === null) {
          return { isOk: false, reason: GONE };
        }
        if (workspaceId === null) {
          return { isOk: false, reason: NO_WORKSPACE };
        }
        const result =
          id === 'reportAction.addTodo'
            ? await state.addMeetingActionTodo({
                workspaceId,
                meetingId: found.meetingId,
                text: found.action.text,
                now: Date.now(),
              })
            : await state.startMeetingActionSession({
                workspaceId,
                meetingId: found.meetingId,
                line: found.action.text,
              });
        if (!result.isOk) {
          return { isOk: false, reason: formatError(result.error) };
        }
        return { isOk: true, touched: [{ kind: 'reportAction', id: args.action }] };
      },
    },
  });

export const REPORT_ACTION_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  reportActionCommand({
    id: 'reportAction.addTodo',
    verb: 'Add to the todos',
    risk: 'act',
    phrases: {
      it: ["aggiungi l'azione ai todo", "metti tra i todo l'azione della riunione"],
      en: ['add the action to the todos', 'turn the meeting action into a todo'],
    },
  }),
  reportActionCommand({
    id: 'reportAction.startSession',
    verb: 'Create a session for',
    risk: 'confirm',
    phrases: {
      it: ["crea una sessione dall'azione", "apri una sessione per l'azione della riunione"],
      en: ['create a session from the action', 'start a session for the meeting action'],
    },
  }),
];
