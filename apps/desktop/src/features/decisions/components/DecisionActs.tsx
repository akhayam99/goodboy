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
  onSelect: () => void;
}>;

export type DecisionMain = Readonly<{
  label: string;
  verb?: string;
  anchor?: string;
  busyLabel?: string;
  isBusy: boolean;
  isDisabled: boolean;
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
        {...actionButtonLookOf({ verb: main.verb ?? main.label, variant: 'primary' })}
        isBusy={main.isBusy}
        data-demo-anchor={main.anchor}
        {...(main.busyLabel !== undefined && { busyLabel: main.busyLabel })}
        disabled={main.isDisabled}
        className="max-w-full min-w-0"
        onClick={onMain}
      >
        <span className="min-w-0 truncate">{main.label}</span>
        {isKeyShown ? (
          <span data-decision-key="" className={cn('inline-flex', !isKeyLive && 'invisible')}>
            <KeyHint keys={formatCombo({ combo: 'Enter' })} isOnTone={!main.isDisabled} />
          </span>
        ) : null}
      </Button>
    );
  const rest = quiet.map((act, index) => (
    <Button
      key={act.label}
      size="sm"
      {...actionButtonLookOf({ verb: act.verb ?? act.label, variant: 'quiet' })}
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
