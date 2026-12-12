import { createStoryAnswer } from './createStoryAnswer';
import type { DirectorStore } from './directorTypes';

type Params = {
  readonly store: DirectorStore;
};

export const installStoryAnswer = ({ store }: Params): void => {
  store.setState({ answerOpenQuestions: createStoryAnswer({ store }) });
};
