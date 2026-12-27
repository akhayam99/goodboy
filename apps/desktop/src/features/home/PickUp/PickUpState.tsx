import { cn, ICON_SIZE, tintClasses } from '@goodboy/ui';
import { sentenceCase } from '../../../shared/utils/sentenceCase';
import type { StatePresentation } from '../../../shared/utils/statePresentation';

type Props = {
  readonly state: StatePresentation;
  readonly hasIcon: boolean;
};

export const PickUpState = ({ state, hasIcon }: Props) => {
  const { icon: Icon, label, tone } = state;
  return (
    <span
      data-pick-up-state=""
      className={cn(
        'flex items-center gap-1 whitespace-nowrap',
        tone === 'neutral' ? 'text-muted-foreground' : tintClasses(tone).text,
      )}
    >
      {hasIcon ? <Icon size={ICON_SIZE.row} aria-hidden className="shrink-0" /> : null}
      {sentenceCase({ text: label })}
    </span>
  );
};
