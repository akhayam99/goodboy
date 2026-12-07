import { ActivityRunScene } from '../ActivityRunScene';
import { OpenQuestionsScene } from '../flow-audit/OpenQuestionsScene';

export const U25_R4_CONTENT_SCENES = {
  'r4-context-summary': () => <ActivityRunScene contextSection="summary" />,
  'r4-questions': () => <OpenQuestionsScene />,
};
