import { Button } from '@goodboy/ui';
import { changelogScreenLabel } from '../../changelogScreens';
import type { ChangelogScreen } from '../../changelogScreens';

type Props = {
  readonly screen: ChangelogScreen | null;
  readonly onOpenScreen?: (params: { readonly screen: ChangelogScreen }) => void;
};

export const OpenScreenLink = ({ screen, onOpenScreen }: Props) => {
  if (screen === null || onOpenScreen === undefined) {
    return null;
  }
  return (
    <Button
      variant="ghost"
      size="sm"
      className="self-start"
      onClick={() => onOpenScreen({ screen })}
    >
      Open {changelogScreenLabel({ screen })}
    </Button>
  );
};
