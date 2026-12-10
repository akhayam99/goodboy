import { BrandSlackScene } from '../brand/SlackScene';
import { NAMES } from '../../../../../shared/utils/names';
import { useSceneClicks } from '../audit/useSceneClicks';

const LABELS: ReadonlyArray<string> = [NAMES.addToMessage, 'Add Figma design'];

export const FeaturesComposerFigmaFieldScene = () => {
  useSceneClicks({
    isReady: true,
    labels: LABELS,
    selector: 'button, [role="menuitem"]',
    match: 'prefix',
    intervalMs: 400,
  });
  return <BrandSlackScene />;
};
