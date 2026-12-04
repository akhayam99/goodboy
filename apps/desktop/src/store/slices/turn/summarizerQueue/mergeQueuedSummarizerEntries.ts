import { mergedLeadSourceOf } from '../leadNotes/mergedLeadSourceOf';
import { turnLabelOf } from '../leadNotes/turnLabelOf';
import { entryTurns } from './entryTurns';
import type { SummarizerQueueEntry } from '../turnHelpers';

const MAX_MERGED_TURN_CHARS = 20_000;

type NoteParams = {
  readonly count: number;
};

const omittedTurnsNote = ({ count }: NoteParams): string =>
  `[${count} earlier turn${count === 1 ? '' : 's'} omitted, over budget]`;

type Params = {
  readonly entries: ReadonlyArray<SummarizerQueueEntry>;
};

export const mergeQueuedSummarizerEntries = ({ entries }: Params): SummarizerQueueEntry => {
  const latest = entries[entries.length - 1]!;
  if (entries.length === 1) {
    return latest;
  }

  const kept: SummarizerQueueEntry[] = [];
  let usedChars = 0;
  let breakIndex = -1;
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index]!;
    const size = entry.turnInput.length + entry.turnOutput.length;
    if (kept.length > 0 && usedChars + size > MAX_MERGED_TURN_CHARS) {
      breakIndex = index;
      break;
    }
    kept.unshift(entry);
    usedChars += size;
  }

  const omitted = breakIndex >= 0 ? breakIndex + 1 : 0;
  const note = omitted > 0 ? [omittedTurnsNote({ count: omitted })] : [];
  const turnInput = [
    ...note,
    ...kept.map((entry, index) => `${turnLabelOf({ entry, index })}\n${entry.turnInput}`),
  ].join('\n\n---\n\n');
  const turnOutput = [
    ...note,
    ...kept.map((entry, index) => `${turnLabelOf({ entry, index })}\n${entry.turnOutput}`),
  ].join('\n\n---\n\n');

  return {
    turnInput,
    turnOutput,
    workingDir: latest.workingDir,
    oversizeRetried: false,
    turnCount: entryTurns({ entries }),
    ...mergedLeadSourceOf({ entries }),
    ...(latest.taskModelOverride != null && { taskModelOverride: latest.taskModelOverride }),
    ...(latest.agentId !== undefined &&
      entries.every((entry) => entry.agentId === latest.agentId) && { agentId: latest.agentId }),
  };
};
