import { useState } from 'react';
import { EmptyLine, FieldError, SearchField } from '@goodboy/ui';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { useShortcutOverrides } from '../../../../shared/keyboard/overrides/useShortcutOverrides';
import { ShortcutGroupSurface } from './ShortcutGroupSurface';
import { SHORTCUT_COLUMNS, shortcutRowsMatching } from './shortcutRows';
import { useShortcutRecorder } from './useShortcutRecorder';

export const ShortcutsSection = () => {
  const overrides = useShortcutOverrides();
  const recorder = useShortcutRecorder({ overrides });
  const [query, setQuery] = useState('');
  const columns = SHORTCUT_COLUMNS.map((column) =>
    column.filter((domain) => shortcutRowsMatching({ domain, query }).length > 0),
  ).filter((column) => column.length > 0);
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
      {columns.length === 0 ? (
        <EmptyLine>{`Nothing matches “${query.trim()}”.`}</EmptyLine>
      ) : (
        <div
          id="keyboard-shortcuts-list"
          className="grid grid-cols-1 items-start gap-default md:grid-cols-2 xl:grid-cols-3"
        >
          {columns.map((column) => (
            <div key={column.join('-')} className="flex min-w-0 flex-col gap-default">
              {column.map((domain) => (
                <ShortcutGroupSurface
                  key={domain}
                  domain={domain}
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
