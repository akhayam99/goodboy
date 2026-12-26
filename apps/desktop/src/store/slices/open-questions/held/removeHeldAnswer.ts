import type { OpenQuestionId } from '@goodboy/types';
import type { SetFn } from '../../../slice-types';
import { releaseFromCount } from './releaseFromCount';
import { writtenAnswers } from './writtenAnswers';

type Params = {
  readonly set: SetFn;
  readonly questionId: OpenQuestionId;
};

export const removeHeldAnswer = ({ set, questionId }: Params): void => {
  writtenAnswers.drop({ questionId });
  releaseFromCount({ set, questionId });
};
