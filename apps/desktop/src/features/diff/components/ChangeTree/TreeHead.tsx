import { useState, type RefObject } from 'react';
import { Button, cn, FOCUS_RING, IconButton, SearchField, useEscapeLayer } from '@goodboy/ui';
import { Search } from '@goodboy/ui/icons';
import { NAMES } from '../../../../shared/utils/names';
import type { FileFind } from '../../hooks/useFileFind';
import { ModeControl, type FilesShown, type ShownParams } from './ModeControl';

type FilesOrderChoice = {
  readonly isByFolders: boolean;
  readonly onToggle: () => void;
};

type Props = {
  readonly shown: FilesShown;
  readonly onShown: (params: ShownParams) => void;
  readonly left: number | null;
  readonly hasAllFiles?: boolean;
  readonly find: FileFind;
  readonly query: string;
  readonly onQuery: (query: string) => void;
  readonly filterRef: RefObject<HTMLInputElement | null>;
  readonly order?: FilesOrderChoice | null;
  readonly shownCount: number;
  readonly total: number;
};

const FIND_A_FILE = 'Find a file';

export const TreeHead = ({
  shown,
  onShown,
  left,
  hasAllFiles = true,
  find,
  query,
  onQuery,
  filterRef,
  order = null,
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
        <ModeControl shown={shown} onShown={onShown} left={left} hasAllFiles={hasAllFiles} />
        {find.isShown ? null : (
          <IconButton
            icon={Search}
            size="xs"
            label={FIND_A_FILE}
            shortcut="diff.focusFilter"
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
      {order === null || query.trim() !== '' ? null : (
        <div className="flex min-h-6 min-w-0 items-center justify-between gap-tight text-meta text-muted-foreground">
          <span className="min-w-0 truncate">
            {order.isByFolders ? 'Sorted by folder' : 'Sorted by what matters'}
          </span>
          <Button size="xs" variant="ghost" onClick={order.onToggle}>
            {order.isByFolders ? 'Sort by what matters' : 'Show folders'}
          </Button>
        </div>
      )}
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
