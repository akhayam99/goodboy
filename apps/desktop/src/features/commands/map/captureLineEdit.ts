import type { ReminderId } from '@goodboy/types';
import { captureDraftOf } from '../../capture/captureDraftOf';
import { NO_NOTE_CHOICE } from '../../capture/noteChoice';
import { noteDueOf } from '../../capture/noteDueOf';
import { parseCapture } from '../../capture/parse/parseCapture';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { captureLineOf } from './captureLineOf';

type EditArgs = {
  readonly line: ReminderId;
  readonly text: string;
};

const GONE = 'That line is gone.';

export const CAPTURE_LINE_EDIT: AnyVoiceCommand = commandFromStoreWrite<EditArgs>({
  command: {
    id: 'captureLine.edit',
    area: 'capture',
    page: 'anywhere',
    args: { line: { kind: 'reminder' }, text: { kind: 'text' } },
    effect: 'write',
    risk: 'reversible',
    undo: 'toast',
    restoredText: 'Line restored',
    phrases: {
      it: ['cambia il promemoria in chiama Robin alle tre', 'riscrivi la riga'],
      en: ['change the reminder to call Robin at three', 'rewrite the line'],
      es: ['cambia el recordatorio a llamar a Robin'],
      fr: ['change le rappel en appeler Robin'],
      de: ['ändere die Erinnerung zu Robin anrufen'],
    },
    pre: ({ args, state }) => {
      if (captureLineOf({ state, entryId: args.line }) === null) {
        return { reason: GONE };
      }
      return args.text.trim() === '' ? { reason: 'Say the new text.' } : null;
    },
    describe: ({ args, state }) =>
      `Change "${captureLineOf({ state, entryId: args.line })?.text ?? 'the line'}" to "${args.text.trim()}"`,
    run: async ({ args, env }) => {
      const entry = captureLineOf({ state: env.getState(), entryId: args.line });
      if (entry === null) {
        return { isOk: false, reason: GONE };
      }
      const now = Date.now();
      const parsed = parseCapture({ text: args.text, now });
      const canMove =
        entry.doneAt === null && (entry.trigger === 'time' || entry.trigger === 'none');
      const { text, dueAt, repeatRule } = captureDraftOf({
        parsed,
        due:
          canMove && !parsed.isDueDefaulted
            ? noteDueOf({ parsed, choice: NO_NOTE_CHOICE, now })
            : null,
      });
      const result = await env.getState().editCapture({
        workspaceId: entry.workspaceId,
        entryId: entry.id,
        text,
        ...(dueAt !== null && { dueAt, repeatRule }),
      });
      return result.isOk
        ? { isOk: true, touched: [{ kind: 'reminder', id: entry.id }] }
        : {
            isOk: false,
            reason:
              result.error instanceof Error ? result.error.message : 'The line did not change.',
          };
    },
  },
});
