import type { WorkspaceId } from '@goodboy/types';
import type { AddCaptureEntryParams } from '../../store/slices/capture/types';
import type { CaptureDraft } from './captureDraftOf';
import type { ResolvedLinks } from './captureLinksOf';
import { captureMeetingOf } from './captureMeetingOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly draft: CaptureDraft;
  readonly links: ResolvedLinks;
};

export const captureSaveOf = ({ workspaceId, draft, links }: Params): AddCaptureEntryParams => ({
  workspaceId,
  kind: draft.kind,
  text: draft.text,
  trigger: draft.kind === 'reminder' ? 'time' : 'none',
  dueAt: draft.dueAt,
  repeatRule: draft.repeatRule,
  target: null,
  meeting: links.meeting === null ? null : captureMeetingOf({ event: links.meeting }),
  repoPath: links.repo?.rootPath ?? null,
  isUndoable: true,
});
