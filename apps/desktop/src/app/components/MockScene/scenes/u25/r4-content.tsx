import { ActivityRunScene } from '../ActivityRunScene';
import { MountsScene } from '../MountsScene';
import { OpenQuestionsScene } from '../flow-audit/OpenQuestionsScene';

export const U25_R4_CONTENT_SCENES = {
  'r4-context-cards': () => <ActivityRunScene contextSection="goal" />,
  'r4-context-summary': () => <ActivityRunScene contextSection="summary" />,
  'r4-overview-title': () => <MountsScene variant="linked-title" />,
  'r4-questions': () => <OpenQuestionsScene />,
};
