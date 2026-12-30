import type { HandleTable, VoiceTool, VoiceToolCall, VoiceToolResult } from '@goodboy/core/voice';
import type { VoiceTurnItem, WorkspaceId } from '@goodboy/types';
import type { ResolvedValue } from '../../../../features/commands/resolvedArgs';
import { listedHandlesOf } from '../../../../features/voice/loop/listedHandlesOf';
import { lookConclusionOf } from '../../../../features/voice/loop/lookConclusionOf';
import { lookMeaningOf } from '../../../../features/voice/loop/lookMeaningOf';
import { readItemOf } from '../../../../features/voice/loop/readItemOf';
import { hasOutsideTitle } from '../../../../features/voice/tools/hasOutsideTitle';
import { privateReadOf } from '../../../../features/voice/privateReads/privateReadOf';
import type { PrivateReadId } from '../../../../features/voice/privateReads/privateReadTypes';
import { isTaskLook } from '../../../../features/voice/thread/isTaskLook';
import { NOT_AVAILABLE } from '../../../../features/voice/tools/look/untrusted/NOT_AVAILABLE';
import { phraseReadsOf } from '../../../../features/voice/tools/look/untrusted/phraseReadsOf';
import { runLookTool } from '../../../../features/voice/tools/runLookTool';
import type { AppStore } from '../../../store';

type Params = {
  readonly call: VoiceToolCall;
  readonly state: AppStore;
  readonly tools: ReadonlyArray<VoiceTool>;
  readonly handles: HandleTable<ResolvedValue>;
  readonly workspaceId: WorkspaceId | null;
  readonly now: number;
};

type Look = {
  readonly isRead: boolean;
  readonly isOutside: boolean;
  readonly isOfOthers: boolean;
  readonly privateRead: PrivateReadId | null;
  readonly result: VoiceToolResult;
  readonly item: VoiceTurnItem;
};

export const lookOnce = ({ call, state, tools, handles, workspaceId, now }: Params): Look => {
  const { tool } = call;
  const run = runLookTool({ tool, args: call.args, state, handles, workspaceId, now });
  const argsLine = JSON.stringify(call.args);
  if (!run.isOk) {
    const text = `Could not read: ${run.reason}`;
    return {
      isRead: false,
      isOutside: false,
      isOfOthers: false,
      privateRead: null,
      result: { tool, argsLine, text, isUntrusted: false },
      item: readItemOf({ tool, concluded: run.reason, isUntrusted: false }),
    };
  }
  const isUntrusted = tools.find((known) => known.name === tool)?.isUntrusted === true;
  const isOutside = isUntrusted || hasOutsideTitle({ tool, data: run.data });
  const concluded = lookConclusionOf({ tool, data: run.data });
  const isAvailable = !concluded.startsWith(NOT_AVAILABLE);
  const privateRead = isAvailable ? privateReadOf({ tool }) : null;
  const reads = phraseReadsOf({ handles });
  const listed = listedHandlesOf({ data: run.data, handles });
  if (isAvailable) {
    reads.looked.add(lookMeaningOf({ call }));
  }
  if (listed.length > 0) {
    reads.listed = listed;
  }
  return {
    isRead: true,
    isOutside,
    isOfOthers: privateRead !== null || isTaskLook({ tool }),
    privateRead,
    result: { tool, argsLine, text: JSON.stringify(run.data), isUntrusted },
    item: readItemOf({ tool, concluded, isUntrusted: isOutside }),
  };
};
