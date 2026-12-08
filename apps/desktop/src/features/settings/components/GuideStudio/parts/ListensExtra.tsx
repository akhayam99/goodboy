import { Band, KeyHint } from '@goodboy/ui';
import { shortcutRangeGlyphs } from '../../../../../shared/keyboard/registry';
import { PrefixTable } from './PrefixTable';
import { shortcutRows } from '../../SettingsStudio/shortcutRows';

export const ListensExtra = () => (
  <div className="flex flex-col gap-section">
    <Band inset="content" label="In Tasks and Notifications" headingLevel={3}>
      <ul className="flex flex-col gap-tight">
        {shortcutRows({ group: 'lists' }).map((row) => (
          <li key={row.key} className="flex items-center justify-between gap-tight text-ui">
            <span className="truncate text-foreground">{row.label}</span>
            <span className="shrink-0">
              <KeyHint keys={shortcutRangeGlyphs({ first: row.first, last: row.last })} />
            </span>
          </li>
        ))}
      </ul>
    </Band>

    <Band inset="content" label="Prefixes" headingLevel={3}>
      <PrefixTable />
    </Band>
  </div>
);
