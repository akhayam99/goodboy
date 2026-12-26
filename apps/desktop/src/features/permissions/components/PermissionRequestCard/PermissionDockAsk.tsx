import type { ReactNode } from 'react';
import { DecisionAsk } from '../../../decisions/decisionSurfaces';
import type { CommandReading } from '../../hooks/useCommandReading';
import type { AskAction } from '../../hooks/usePermissionAsk';
import { CommandToAllow } from '../CommandToAllow';

type Props = {
  readonly id: string;
  readonly asker: string;
  readonly question: string;
  readonly look: 'page' | 'row';
  readonly allowLabel: string;
  readonly reading: CommandReading;
  readonly canAct: boolean;
  readonly isBusy: boolean;
  readonly isAllowHeld: boolean;
  readonly pending: AskAction | null;
  readonly alwaysAllowLabel: string | null;
  readonly allowRefusal: string | null;
  readonly openAsker: (() => void) | null;
  readonly moreActions: ReactNode;
  readonly onAllow: () => void;
  readonly onAlwaysAllow: () => void;
  readonly onDeny: () => void;
};

export const PermissionDockAsk = ({
  id,
  asker,
  question,
  look,
  allowLabel,
  reading,
  canAct,
  isBusy,
  isAllowHeld,
  pending,
  alwaysAllowLabel,
  allowRefusal,
  openAsker,
  moreActions,
  onAllow,
  onAlwaysAllow,
  onDeny,
}: Props) => (
  <DecisionAsk
    id={id}
    asker={asker}
    question={question}
    short="A permission is needed"
    look={look}
    status={allowRefusal ?? reading.note}
    main={
      canAct && allowRefusal === null && reading.isWhole
        ? {
            label: allowLabel,
            verb: 'allow',
            isBusy: pending === 'allow',
            isDisabled: isAllowHeld,
            isGray: reading.hasUnseen,
          }
        : null
    }
    quiet={
      canAct
        ? [
            ...(reading.showAllLabel === null || allowRefusal !== null
              ? []
              : [{ label: reading.showAllLabel, isFilled: true, onSelect: reading.showAll }]),
            ...(alwaysAllowLabel === null
              ? []
              : [
                  {
                    label: alwaysAllowLabel,
                    verb: 'always allow',
                    isBusy: pending === 'alwaysAllow',
                    isDisabled: isAllowHeld,
                    onSelect: onAlwaysAllow,
                  },
                ]),
            {
              label: 'Deny',
              isNo: true,
              isBusy: pending === 'deny',
              isDisabled: isBusy,
              onSelect: onDeny,
            },
            ...(openAsker === null ? [] : [{ label: 'Open agent', onSelect: openAsker }]),
          ]
        : []
    }
    menu={canAct ? moreActions : null}
    isKeyAllowed={reading.isKeyAllowed}
    hasOwnFold
    onAnswer={onAllow}
  >
    <CommandToAllow reading={reading} />
  </DecisionAsk>
);
