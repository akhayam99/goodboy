import { useState, type RefObject } from 'react';
import { cn, FOCUS_RING, IconButton, SearchField, useEscapeLayer } from '@goodboy/ui';
import { Search } from '@goodboy/ui/icons';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';
import type { FileFind } from '../../hooks/useFileFind';
import { ModeControl, type FilesShown, type ShownParams } from './ModeControl';

type Props = {
  readonly shown: FilesShown;
  readonly onShown: (params: ShownParams) => void;
  readonly left: number | null;
  readonly find: FileFind;
  readonly query: string;
  readonly onQuery: (query: string) => void;
  readonly filterRef: RefObject<HTMLInputElement | null>;
  readonly shownCount: number;
  readonly total: number;
};

const FIND_A_FILE = 'Find a file';

export const TreeHead = ({
  shown,
  onShown,
  left,
  find,
  query,
  onQuery,
  filterRef,
  shownCount,
  total,
}: Props) => {
  const [isTyping, setIsTyping] = useState(false);
  useEscapeLayer(() => {
    if (query !== '') {
      onQuery('');
      return;
    }
    filterRef.current?.blur();
    find.close();
  }, isTyping);
  return (
    <div className="flex flex-col gap-tight px-2 pt-2 pb-4">
      <div className="flex min-w-0 items-center justify-between gap-tight">
        <ModeControl shown={shown} onShown={onShown} left={left} />
        {find.isShown ? null : (
          <IconButton
            icon={Search}
            size="xs"
            label={FIND_A_FILE}
            tooltip={`${FIND_A_FILE}  ${shortcutGlyphs('diff.focusFilter')}`}
            onClick={find.open}
          />
        )}
      </div>
      {find.isShown ? (
        <SearchField
          inputRef={filterRef}
          value={query}
          onChange={onQuery}
          onFocus={() => setIsTyping(true)}
          onBlur={() => setIsTyping(false)}
          autoFocus={find.isByHand}
          placeholder={NAMES.searchFiles}
          ariaLabel={NAMES.searchFiles}
          clearLabel={NAMES.clearFilter}
          data-diff-filter=""
        />
      ) : null}
      {query.trim() === '' ? null : (
        <p className="flex items-center gap-2 text-meta tabular-nums text-muted-foreground">
          <span>
            Showing {shownCount} of {total}
          </span>
          <button
            type="button"
            onClick={() => onQuery('')}
            className={cn('rounded-sm text-primary hover:underline', FOCUS_RING)}
          >
            Clear
          </button>
        </p>
      )}
    </div>
  );
};
