import type { EvalCase } from '../../voiceEvalTypes';
import { REVIEW_SCENES, type ReviewScene } from './reviewSceneTable';

type Params = {
  readonly evalCase: EvalCase;
  readonly commandId: string;
};

export const reviewSceneOf = ({ evalCase, commandId }: Params): ReviewScene | null => {
  const scene = REVIEW_SCENES[commandId] ?? null;
  if (commandId === 'reviewComment.resolve' && /already|già/u.test(evalCase.said)) {
    return { kind: 'new', git: 'replied' };
  }
  if (commandId === 'reviewComment.fixAnyway' && /agent/u.test(evalCase.said)) {
    return { kind: 'replyOnly' };
  }
  return scene;
};
