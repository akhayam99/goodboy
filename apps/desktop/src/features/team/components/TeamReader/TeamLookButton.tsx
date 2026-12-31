import { Button, ICON_SIZE, IconButton } from '@goodboy/ui';
import { ScanSearch } from '@goodboy/ui/icons';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { LOOK_VERB } from '../../bug/LOOK_VERB';

type Props = {
  readonly isFirst: boolean;
  readonly isDisabled: boolean;
  readonly onLook: () => void;
};

export const TeamLookButton = ({ isFirst, isDisabled, onLook }: Props) => (
  <>
    {isFirst ? (
      <Button
        variant="secondary"
        size="xs"
        className="shrink-0 @max-[480px]:hidden"
        disabled={isDisabled}
        onClick={onLook}
      >
        <ScanSearch size={ICON_SIZE.row} aria-hidden className="shrink-0" />
        {LOOK_VERB}
      </Button>
    ) : null}
    <span className={isFirst ? 'hidden @max-[480px]:flex' : 'flex'}>
      <IconButton
        icon={ScanSearch}
        label={LOOK_VERB}
        shortcut={shortcutGlyphs('list.look')}
        disabled={isDisabled}
        onClick={onLook}
      />
    </span>
  </>
);
