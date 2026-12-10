import { BrandSlackScene } from '../brand/SlackScene';
import { NAMES } from '../../../../../shared/utils/names';
import { useSceneClicks } from '../audit/useSceneClicks';
import { useFillFigmaField } from './useFillFigmaField';

const LABELS: ReadonlyArray<string> = [NAMES.addToMessage, 'Add Figma design'];
const WRONG_LINK = 'https://example.test/design/AcmeFileKey123/Harborline?node-id=12-34';

export const FeaturesComposerFigmaErrorScene = () => {
  useSceneClicks({
    isReady: true,
    labels: LABELS,
    selector: 'button, [role="menuitem"]',
    match: 'prefix',
    intervalMs: 400,
  });
  useFillFigmaField({ text: WRONG_LINK });
  return <BrandSlackScene />;
};
