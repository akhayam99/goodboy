import type { ReactNode } from 'react';
import { DecisionAsk, DecisionCommand } from '../../../decisions/decisionSurfaces';
import type { AskAction } from '../../hooks/usePermissionAsk';

type Props = {
  readonly id: string;
  readonly asker: string;
  readonly question: string;
  readonly look: 'page' | 'row';
  readonly command: string | null;
  readonly canAct: boolean;
  readonly isBusy: boolean;
  readonly pending: AskAction | null;
  readonly alwaysAllowLabel: string | null;
  readonly allowRefusal: string | null;
  readonly openAsker: (() => void) | null;
  readonly moreActions: ReactNode;
  readonly onAllow: () => void;
  readonly onAlwaysAllow: () => void;
  readonly onDeny: () => void;
};

const ALLOW = 'Allow and continue';

export const PermissionDockAsk = ({
  id,
  asker,
  question,
  look,
  command,
  canAct,
  isBusy,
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
    status={allowRefusal}
    main={
      canAct && allowRefusal === null
        ? {
            label: ALLOW,
            verb: 'allow',
            isBusy: pending === 'allow',
            isDisabled: isBusy,
          }
        : null
    }
    quiet={
      canAct
        ? [
            ...(alwaysAllowLabel === null
              ? []
              : [
                  {
                    label: alwaysAllowLabel,
                    verb: 'always allow',
                    isBusy: pending === 'alwaysAllow',
                    isDisabled: isBusy,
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
    isKeyAllowed
    hasOwnFold
    onAnswer={onAllow}
  >
    {command === null ? null : <DecisionCommand command={command} />}
  </DecisionAsk>
);
