import { useState } from 'react';
import {
  Button,
  Chip,
  ICON_SIZE,
  Input,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  useDropdown,
} from '@goodboy/ui';
import { CircleDollarSign } from '@goodboy/ui/icons';
import { ComposerSetting } from '../../shared/components/ComposerSurface/ComposerSetting';
import { parseSpendLimit } from '../../shared/utils/spendLimit/parseSpendLimit';
import { spendLimitDoubtOf } from '../../shared/utils/spendLimit/spendLimitDoubtOf';
import { AutoLimitChoices } from './AutoLimitChoices';
import { AUTO_LIMIT_COPY, type AutoLimitKind } from './autoLimitCopy';
import type { AutoTreeLimitView } from './useAutoTreeLimit';

type Props = {
  readonly limit: Pick<
    AutoTreeLimitView,
    'usd' | 'isFromSession' | 'isDefault' | 'defaultUsd' | 'change'
  > & { readonly tiers?: string };
  readonly kind: AutoLimitKind;
  readonly isDisabled: boolean;
  readonly onChangeDefault?: () => void;
};

type TextParams = {
  readonly usd: number | null;
};

const INPUT_ID = 'auto-tree-limit';

const POPOVER_HEIGHT_PX = 320;

const amountTextOf = ({ usd }: TextParams): string => (usd === null ? '' : String(usd));

export const AutoLimitChip = ({ limit, kind, isDisabled, onChangeDefault }: Props) => {
  const { usd, isFromSession, isDefault, defaultUsd, change, tiers = '' } = limit;
  const dropdown = useDropdown({
    disabled: isDisabled,
    width: POPOVER_WIDTH_CLASS.standard,
    expectedWidth: POPOVER_WIDTH_PX.standard,
    expectedHeight: POPOVER_HEIGHT_PX,
  });
  const { toggle, close } = dropdown;
  const [draft, setDraft] = useState(amountTextOf({ usd }));
  const parsed = parseSpendLimit({ draft });
  const isInvalid = draft.trim() !== '' && parsed === null;
  const title = AUTO_LIMIT_COPY.titleOf({ kind });
  const name = isDefault
    ? `${AUTO_LIMIT_COPY.labelOf({ usd })} · ${AUTO_LIMIT_COPY.defaultTag}`
    : AUTO_LIMIT_COPY.labelOf({ usd });

  if (isFromSession) {
    return (
      <Chip tone="neutral" kind="reference" label={name} title={AUTO_LIMIT_COPY.fromSession} />
    );
  }

  return (
    <ComposerSetting
      dropdown={dropdown}
      onToggle={() => {
        setDraft(amountTextOf({ usd }));
        toggle();
      }}
      name={name}
      title={title}
      icon={<CircleDollarSign size={ICON_SIZE.row} aria-hidden />}
      value={AUTO_LIMIT_COPY.valueOf({ usd })}
      isChanged={!isDefault}
      isDisabled={isDisabled}
      tooltip={name}
      foot={AUTO_LIMIT_COPY.footOf({ usd: defaultUsd })}
    >
      <div className="flex flex-col gap-3 p-3">
        <div className="flex min-w-0 items-baseline justify-between gap-2">
          <p className="text-meta text-foreground">{title}</p>
          {onChangeDefault === undefined ? null : (
            <Button variant="ghost" size="xs" onClick={onChangeDefault}>
              {AUTO_LIMIT_COPY.changeDefault}
            </Button>
          )}
        </div>
        <p className="text-meta text-muted-foreground">{AUTO_LIMIT_COPY.helpOf({ usd })}</p>
        <AutoLimitChoices
          usd={usd}
          defaultUsd={defaultUsd}
          onPick={(amount) => {
            change(amount);
            close();
          }}
        />
        {tiers === '' ? null : <p className="text-meta text-muted-foreground">{tiers}</p>}
        <label htmlFor={INPUT_ID} className="text-meta text-muted-foreground">
          {AUTO_LIMIT_COPY.other}
        </label>
        <Input
          id={INPUT_ID}
          type="text"
          inputMode="decimal"
          value={draft}
          aria-invalid={isInvalid}
          onChange={(event) => setDraft(event.target.value)}
        />
        {isInvalid ? (
          <p className="text-meta text-danger">
            {spendLimitDoubtOf({ draft }) ?? AUTO_LIMIT_COPY.invalid}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          {usd === null ? null : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                change(null);
                close();
              }}
            >
              {AUTO_LIMIT_COPY.noLimit}
            </Button>
          )}
          <Button
            size="sm"
            disabled={parsed === null}
            onClick={() => {
              if (parsed !== null) {
                change(parsed);
                close();
              }
            }}
          >
            {AUTO_LIMIT_COPY.use}
          </Button>
        </div>
      </div>
    </ComposerSetting>
  );
};
