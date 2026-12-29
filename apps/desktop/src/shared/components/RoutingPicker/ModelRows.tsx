import { useState, type ReactNode } from 'react';
import { Check, EyeOff } from '@goodboy/ui/icons';
import { EmptyLine, ICON_SIZE, SearchField, SelectableRow, TruncatedText } from '@goodboy/ui';
import type { ModelAxes, ModelAxisOption, ModelKey } from '@goodboy/types';
import { ROUTING_PICKER_CONSTANTS } from './constants';
import { moveWithArrows } from './moveWithArrows';

type Props = {
  readonly axis: ModelAxes['model'];
  readonly activeVersion: string | null;
  readonly hiddenKeys: ReadonlySet<ModelKey> | undefined;
  readonly activeDetail: ReactNode;
  readonly onSelect: (modelKey: ModelKey) => void;
};

type NameParams = {
  readonly option: ModelAxisOption;
};

const fullNameOf = ({ option }: NameParams): string =>
  option.detail === undefined ? option.label : `${option.label}, ${option.detail}`;

export const ModelRows = ({ axis, activeVersion, hiddenKeys, activeDetail, onSelect }: Props) => {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const hasSearch = axis.options.length > ROUTING_PICKER_CONSTANTS.modelListThreshold;
  const shown = axis.options.filter(
    (option) => needle === '' || fullNameOf({ option }).toLowerCase().includes(needle),
  );
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {hasSearch ? (
        <SearchField ariaLabel="Search models" value={query} onChange={setQuery} />
      ) : null}
      <div
        role="group"
        aria-label={axis.label}
        onKeyDown={(event) => moveWithArrows({ event, orientation: 'vertical' })}
        className="flex flex-col gap-1"
      >
        {shown.length === 0 ? <EmptyLine className="px-tight">Nothing matches</EmptyLine> : null}
        {shown.map((option) => {
          const isActive = option.id === axis.activeId;
          const isHidden = hiddenKeys?.has(option.modelKey) ?? false;
          return (
            <div key={option.id} className="flex flex-col gap-1">
              <SelectableRow
                selected={isActive}
                isPressed={isActive}
                ariaLabel={fullNameOf({ option })}
                dataAttributes={{ 'data-roving': true }}
                onClick={() => onSelect(option.modelKey)}
                className="min-h-8 items-center gap-tight px-tight text-body text-foreground"
              >
                <span className="inline-flex w-4 shrink-0 text-primary" aria-hidden>
                  {isActive ? <Check size={ICON_SIZE.mark} /> : null}
                </span>
                <TruncatedText className="min-w-0 flex-1">{option.label}</TruncatedText>
                {option.detail !== undefined ? (
                  <TruncatedText className="max-w-[40%] shrink-0 text-meta text-muted-foreground">
                    {option.detail}
                  </TruncatedText>
                ) : null}
                {isHidden ? (
                  <EyeOff
                    size={ICON_SIZE.mark}
                    aria-label="Hidden in the picker"
                    className="shrink-0 text-muted-foreground"
                  />
                ) : null}
                {isActive && activeVersion != null ? (
                  <span className="shrink-0 text-meta text-muted-foreground" aria-hidden>
                    {activeVersion}
                  </span>
                ) : null}
              </SelectableRow>
              {isActive ? activeDetail : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};
