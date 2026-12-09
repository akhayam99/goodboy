import { useState } from 'react';
import { EmptyLine, FieldError, SearchField } from '@goodboy/ui';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { useShortcutOverrides } from '../../../../shared/keyboard/overrides/useShortcutOverrides';
import { ShortcutGroupSurface } from './ShortcutGroupSurface';
import { ShortcutPlaneTable } from './ShortcutPlaneTable';
import { SHORTCUT_COLUMNS, shortcutRowsMatching } from './shortcutRows';
import { useShortcutRecorder } from './useShortcutRecorder';

export const ShortcutsSection = () => {
  const overrides = useShortcutOverrides();
  const recorder = useShortcutRecorder({ overrides });
  const [query, setQuery] = useState('');
  const isSearching = query.trim() !== '';
  const matchingGroups = SHORTCUT_COLUMNS.flat().filter(
    (group) => shortcutRowsMatching({ group, query }).length > 0,
  );
  const columns = isSearching ? [matchingGroups] : SHORTCUT_COLUMNS;
  return (
    <div className="flex flex-col gap-default">
      <p className="text-meta text-muted-foreground">
        {`Click a key to change it. On a row, right click or ${shortcutGlyphs('menu.open')} opens its actions.`}
      </p>
      <SearchField
        value={query}
        onChange={setQuery}
        ariaLabel="Search shortcuts"
        placeholder="Search by action or key"
        autoComplete="off"
        spellCheck={false}
      />
      <FieldError id={recorder.messageId} error={recorder.message} />
      {isSearching ? null : <ShortcutPlaneTable />}
      {isSearching && matchingGroups.length === 0 ? (
        <EmptyLine>{`Nothing matches “${query.trim()}”.`}</EmptyLine>
      ) : (
        <div
          id="keyboard-shortcuts-list"
          className={isSearching ? 'grid grid-cols-1 gap-default' : 'grid grid-cols-2 gap-default'}
        >
          {columns.map((column) => (
            <div
              key={column.join('-')}
              className="flex min-w-0 flex-col gap-default [&>section:last-child]:flex-1"
            >
              {column.map((group) => (
                <ShortcutGroupSurface
                  key={group}
                  group={group}
                  query={query}
                  overrides={overrides}
                  recorder={recorder}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
