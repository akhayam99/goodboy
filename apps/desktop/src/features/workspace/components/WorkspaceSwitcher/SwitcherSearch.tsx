import type { RefCallback } from 'react';
import { PopoverPin, SearchField } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';

export type SwitcherQuery = {
  readonly query: string;
};

type Props = SwitcherQuery & {
  readonly attachField: RefCallback<HTMLInputElement>;
  readonly isShown: boolean;
  readonly onSearch: (params: SwitcherQuery) => void;
  readonly onFocusChange: (isFocused: boolean) => void;
};

export const SwitcherSearch = ({ attachField, query, isShown, onSearch, onFocusChange }: Props) => (
  <PopoverPin edge="start">
    <div className={isShown ? 'px-1 pt-1' : 'sr-only'}>
      <SearchField
        inputRef={attachField}
        value={query}
        onChange={(next) => onSearch({ query: next })}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
        tabIndex={isShown ? 0 : -1}
        placeholder={NAMES.searchWorkspaces}
        ariaLabel={NAMES.searchWorkspaces}
      />
    </div>
  </PopoverPin>
);
