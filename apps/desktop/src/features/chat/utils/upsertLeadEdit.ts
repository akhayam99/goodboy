import type { TurnEvent } from '@goodboy/types';
import type { TranscriptItem } from './transcript-items';

type UpsertLeadEditParams = {
  readonly items: TranscriptItem[];
  readonly event: Extract<TurnEvent, { kind: 'lead_edit' }>;
};

export const upsertLeadEdit = ({ items, event }: UpsertLeadEditParams): void => {
  const edit: Extract<TranscriptItem, { kind: 'lead_edit' }> = {
    kind: 'lead_edit',
    key: `lead-edit-${event.sha}-${event.state}`,
    runId: event.runId,
    state: event.state,
    sha: event.sha,
    parentSha: event.parentSha,
    mountId: event.mountId,
    worktreePath: event.worktreePath,
    branch: event.branch,
    summary: event.summary,
    files: event.files,
  };
  const earlier = items.findIndex((item) => item.kind === 'lead_edit' && item.sha === event.sha);
  if (earlier < 0) {
    items.push(edit);
    return;
  }
  items[earlier] = edit;
};
