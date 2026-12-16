import type { SessionId } from '@goodboy/types';
import { NEW_FORM_KIND } from '../../actions/kinds/newForm';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { sessionLabelOf } from './sessionLabelOf';

type SessionArgs = {
  readonly session: SessionId;
};

type Params = {
  readonly actionId: 'newForm.report' | 'newForm.wireframe';
  readonly noun: string;
  readonly phrases: CommandPhrases;
};

const newFormCommand = ({ actionId, noun, phrases }: Params): AnyVoiceCommand =>
  commandFromAction<SessionArgs>({
    actions: NEW_FORM_KIND.actions,
    actionId,
    area: 'documents',
    page: 'anywhere',
    args: { session: { kind: 'session', isScreenDefault: true } },
    effect: 'navigate',
    undo: 'none',
    phrases,
    target: ({ args }) => ({ kind: 'newForm', facts: { sessionId: args.session } }),
    describe: ({ args, state }) =>
      `Open the new ${noun} form in ${sessionLabelOf({ state, sessionId: args.session })}`,
    touched: ({ args }) => [{ kind: 'session', id: args.session }],
  });

export const NEW_FORM_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  newFormCommand({
    actionId: 'newForm.report',
    noun: 'report',
    phrases: {
      it: ['nuovo report', 'prepara un report su questa sessione'],
      en: ['new report', 'set up a report on this session'],
    },
  }),
  newFormCommand({
    actionId: 'newForm.wireframe',
    noun: 'wireframe',
    phrases: {
      it: ['nuovo wireframe', 'prepara un wireframe'],
      en: ['new wireframe', 'set up a wireframe'],
    },
  }),
];
