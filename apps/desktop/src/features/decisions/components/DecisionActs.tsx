import type { ReactNode } from 'react';
import { Button, KeyHint, cn } from '@goodboy/ui';
import { formatCombo } from '../../../shared/keyboard/formatCombo';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';

export type DecisionQuiet = Readonly<{
  label: string;
  verb?: string;
  hint?: string;
  isNo?: boolean;
  isBusy?: boolean;
  isDisabled?: boolean;
  isFilled?: boolean;
  onSelect: () => void;
}>;

export type DecisionMain = Readonly<{
  label: string;
  verb?: string;
  busyLabel?: string;
  isBusy: boolean;
  isDisabled: boolean;
  isGray?: boolean;
}>;

type Props = {
  readonly main: DecisionMain | null;
  readonly quiet: ReadonlyArray<DecisionQuiet>;
  readonly menu: ReactNode;
  readonly isChoice: boolean;
  readonly isKeyShown: boolean;
  readonly isKeyLive: boolean;
  readonly onMain: () => void;
};

export const DecisionActs = ({
  main,
  quiet,
  menu,
  isChoice,
  isKeyShown,
  isKeyLive,
  onMain,
}: Props) => {
  const verb =
    main === null ? null : (
      <Button
        size="sm"
        {...actionButtonLookOf({
          verb: main.verb ?? main.label,
          variant: main.isGray === true ? 'secondary' : 'primary',
        })}
        isBusy={main.isBusy}
        {...(main.busyLabel !== undefined && { busyLabel: main.busyLabel })}
        disabled={main.isDisabled}
        className="max-w-full min-w-0"
        data-demo-anchor="decision-main"
        onClick={onMain}
      >
        <span className="min-w-0 truncate">{main.label}</span>
        {isKeyShown ? (
          <span data-decision-key="" className={cn('inline-flex', !isKeyLive && 'invisible')}>
            <KeyHint
              keys={formatCombo({ combo: 'Enter' })}
              isOnTone={!main.isDisabled && main.isGray !== true}
            />
          </span>
        ) : null}
      </Button>
    );
  const rest = quiet.map((act, index) => (
    <Button
      key={act.label}
      size="sm"
      {...actionButtonLookOf({
        verb: act.verb ?? act.label,
        variant: act.isFilled === true ? 'primary' : 'quiet',
      })}
      isFlush={isChoice && index === 0}
      isBusy={act.isBusy === true}
      disabled={act.isDisabled === true}
      {...(act.hint !== undefined && { title: act.hint })}
      onClick={act.onSelect}
    >
      {act.label}
    </Button>
  ));
  if (!isChoice) {
    return (
      <div data-decision-acts="" className="flex min-w-0 flex-wrap items-center gap-tight">
        {verb}
        {rest}
        {menu}
      </div>
    );
  }
  return (
    <div
      data-decision-acts=""
      className="flex min-w-0 flex-wrap items-center justify-between gap-tight"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        {rest}
        {menu}
      </div>
      {verb}
    </div>
  );
};
