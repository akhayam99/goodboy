import type { ReminderKind, WorkspaceId } from '@goodboy/types';
import { captureDayTextOf } from '../../capture/captureDayTextOf';
import { captureDraftOf, type CaptureDraft } from '../../capture/captureDraftOf';
import { captureLinksOf } from '../../capture/captureLinksOf';
import { captureSaveOf } from '../../capture/captureSaveOf';
import { parseCapture } from '../../capture/parse/parseCapture';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type CaptureArgs = {
  readonly text: string;
  readonly workspace?: WorkspaceId;
};

type Params = {
  readonly id: string;
  readonly kindOverride: ReminderKind | null;
  readonly verb: string;
  readonly empty: string;
  readonly phrases: CommandPhrases;
};

type DraftParams = Pick<Params, 'kindOverride'> & {
  readonly text: string;
  readonly now: number;
};

const NO_WORKSPACE = 'Open a workspace first.';

const draftOf = ({ text, kindOverride, now }: DraftParams): CaptureDraft =>
  captureDraftOf({
    parsed: parseCapture({ text, now, isReminder: kindOverride === 'reminder' }),
    kindOverride,
    now,
  });

export const captureAddCommand = ({
  id,
  kindOverride,
  verb,
  empty,
  phrases,
}: Params): AnyVoiceCommand =>
  commandFromStoreWrite<CaptureArgs>({
    command: {
      id,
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
      phrases,
      pre: ({ args }) => {
        if (args.text.trim() === '') {
          return { reason: empty };
        }
        return args.workspace === undefined ? { reason: NO_WORKSPACE } : null;
      },
      describe: ({ args }) => {
        const now = Date.now();
        const day = captureDayTextOf({
          draft: draftOf({ text: args.text, kindOverride, now }),
          now,
        });
        return `${verb} "${args.text.trim()}"${day === null ? '' : ` for ${day}`}`;
      },
      run: async ({ args, env }) => {
        const state = env.getState();
        const workspaceId = args.workspace;
        if (workspaceId === undefined) {
          return { isOk: false, reason: NO_WORKSPACE };
        }
        const now = Date.now();
        const draft = draftOf({ text: args.text, kindOverride, now });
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
