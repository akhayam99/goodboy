import type { AttachmentInput, ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import type { OutsideText } from '../../store/runtime/outsideText/types';
import type { AppStore } from '../../store/store';
import { workPromptOf, type WorkBrief } from './workBrief';

type WorkTarget =
  | { readonly kind: 'new'; readonly projectIds: ReadonlyArray<ProjectId> }
  | { readonly kind: 'add'; readonly sessionId: SessionId };

export type StartedWork = {
  readonly sessionId: SessionId;
  readonly ask: string;
  readonly outsideTexts: ReadonlyArray<OutsideText>;
};

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly brief: WorkBrief;
  readonly target: WorkTarget;
  readonly createSession: AppStore['createSession'];
  readonly attachmentInputs?: ReadonlyArray<AttachmentInput>;
  readonly addGoalAttachments?: AppStore['addGoalAttachments'];
};

export const startWorkFromChat = async ({
  workspaceId,
  brief,
  target,
  createSession,
  attachmentInputs = [],
  addGoalAttachments,
}: Params): Promise<StartedWork> => {
  const prompt = workPromptOf({ brief });
  const outsideTexts: ReadonlyArray<OutsideText> = [
    { source: 'the chat', text: `${prompt}\n${brief.title}`, isDraft: true },
  ];
  if (target.kind === 'add') {
    if (attachmentInputs.length > 0 && addGoalAttachments !== undefined) {
      await addGoalAttachments({ type: 'session', id: target.sessionId }, attachmentInputs);
    }
    return { sessionId: target.sessionId, ask: `${brief.title}\n\n${prompt}`, outsideTexts };
  }
  const [primaryProjectId, ...additionalProjectIds] = target.projectIds;
  const { session } = await createSession({
    workspaceId,
    goal: prompt,
    title: brief.title,
    outsideTexts,
    ...(attachmentInputs.length > 0 && { attachmentInputs }),
    ...(primaryProjectId !== undefined && { projectId: primaryProjectId }),
    ...(additionalProjectIds.length > 0 && { additionalProjectIds }),
  });
  return { sessionId: session.id, ask: prompt, outsideTexts };
};
