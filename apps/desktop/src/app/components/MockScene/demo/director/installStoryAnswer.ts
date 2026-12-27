import { createStoryAnswer } from './createStoryAnswer';
import type { DirectorStore } from './directorTypes';

type Params = {
  readonly store: DirectorStore;
};

export const installStoryAnswer = ({ store }: Params): void => {
  const { holdAnswer } = store.getState();
  store.setState({
    answerOpenQuestions: createStoryAnswer({ store }),
    holdAnswer: ({ question, ...rest }) => {
      const isHeld = holdAnswer({ question, ...rest });
      if (isHeld) {
        void store.getState().sendHeldAnswer({ questionId: question.id });
      }
      return isHeld;
    },
  });
};
