import { Button, FormActions, ICON_SIZE, Kbd } from '@goodboy/ui';
import { ArrowRight } from '@goodboy/ui/icons';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly label: string;
  readonly isBusy: boolean;
  readonly canStart: boolean;
  readonly hasBrief: boolean;
  readonly onStart: () => void;
  readonly onCancel: (() => void) | undefined;
};

export const LaunchActions = ({ label, isBusy, canStart, hasBrief, onStart, onCancel }: Props) => (
  <FormActions
    className="px-1"
    leading={
      hasBrief ? (
        <p className="min-w-0 truncate px-1 text-meta text-faint-foreground">
          Edited text is never replaced by the brief.
        </p>
      ) : null
    }
  >
    {onCancel === undefined || isBusy ? null : (
      <Button variant="ghost" size="sm" onClick={onCancel}>
        Cancel
      </Button>
    )}
    <Button
      size="sm"
      onClick={onStart}
      isBusy={isBusy}
      busyLabel={NAMES.starting}
      disabled={!canStart}
      className="shrink-0"
    >
      {label}
      {!isBusy ? (
        <Kbd look="inline" isOnTone aria-hidden>
          {shortcutGlyphs('composer.submit')}
        </Kbd>
      ) : null}
      {!isBusy ? <ArrowRight size={ICON_SIZE.row} aria-hidden /> : null}
    </Button>
  </FormActions>
);
