import type { SliceDeps } from '../../slice-types';
import { sendAskQuestion } from './sendAskQuestion';

export const createAskActions = ({ set, get }: SliceDeps) => ({
  sendAskQuestion: sendAskQuestion(set, get),
});
