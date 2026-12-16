import type { WorkspaceId } from '@goodboy/types';
import { captureDraftOf } from '../../capture/captureDraftOf';
import { captureLinksOf } from '../../capture/captureLinksOf';
import { captureSaveOf } from '../../capture/captureSaveOf';
import { parseCapture } from '../../capture/parse/parseCapture';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type CaptureArgs = {
  readonly text: string;
  readonly workspace?: WorkspaceId;
};

const EMPTY = 'Say what to jot down.';

const NO_WORKSPACE = 'Open a workspace first.';

export const CAPTURE_ADD: AnyVoiceCommand = commandFromStoreWrite<CaptureArgs>({
  command: {
    id: 'capture.add',
    area: 'calendar',
    page: 'anywhere',
    args: {
      text: { kind: 'text' },
      workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true },
    },
    effect: 'write',
    risk: 'reversible',
    undo: 'toast',
    restoredText: 'Line removed',
    phrases: {
      it: ['annota', 'ricordami di', 'segnati'],
      en: ['jot down', 'remind me to', 'note that'],
      es: ['apunta', 'recuérdame'],
      fr: ['note', 'rappelle-moi de'],
      de: ['notier', 'erinnere mich daran'],
    },
    pre: ({ args }) => {
      if (args.text.trim() === '') {
        return { reason: EMPTY };
      }
      return args.workspace === undefined ? { reason: NO_WORKSPACE } : null;
    },
    describe: ({ args }) => `Jot down "${args.text.trim()}"`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const workspaceId = args.workspace;
      if (workspaceId === undefined) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      const now = Date.now();
      const draft = captureDraftOf({
        parsed: parseCapture({ text: args.text, now }),
        kindOverride: null,
        now,
      });
      const links = captureLinksOf({
        meetingWord: draft.meetingWord,
        repoWord: draft.repoWord,
        events: state.calendarDay?.events ?? [],
        projects: state.projects.filter((project) => project.workspaceId === workspaceId),
        call: null,
        isCallLinked: false,
      });
      const result = await state.addCaptureEntry(captureSaveOf({ workspaceId, draft, links }));
      if (!result.isOk) {
        return { isOk: false, reason: "Couldn't save the line. Nothing was added." };
      }
      return { isOk: true, touched: [{ kind: 'reminder', id: result.value.id }] };
    },
  },
});
