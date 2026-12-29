import { Band, KeyHint, TruncatedText } from '@goodboy/ui';
import { isOffered } from '../../../../shared/platform/isOffered';
import { HOLD_TO_TALK_ROW, isHoldToTalkRowShown } from './holdToTalkRow';
import { ShortcutRowKeys } from './ShortcutRowKeys';
import { shortcutRowsMatching } from './shortcutRows';
import { SHORTCUT_DOMAINS } from './shortcutDomains';
import type { ShortcutDomain } from './shortcutDomains';
import type { ShortcutRecorder } from './useShortcutRecorder';

type Props = {
  readonly domain: ShortcutDomain;
  readonly query: string;
  readonly overrides: Readonly<Record<string, string>>;
  readonly recorder: ShortcutRecorder;
};

export const ShortcutGroupSurface = ({ domain, query, overrides, recorder }: Props) => {
  const entry = SHORTCUT_DOMAINS.find((candidate) => candidate.domain === domain);
  const rows = shortcutRowsMatching({ domain, query });
  const isHoldShown = isHoldToTalkRowShown({
    domain,
    query,
    hasFnKey: isOffered({ thing: 'fnKey' }),
  });
  if (entry === undefined || (rows.length === 0 && !isHoldShown)) {
    return null;
  }
  return (
    <Band inset="content" label={entry.label} hint={entry.hint} headingLevel={2}>
      <ul className="flex flex-col gap-tight">
        {rows.map((row) => (
          <li
            key={row.key}
            className="group/shortcut flex items-center justify-between gap-default text-meta"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <TruncatedText className="text-muted-foreground">{row.label}</TruncatedText>
              {row.also.length > 0 ? (
                <TruncatedText className="text-faint-foreground">
                  {`Also: ${row.also.join(', ')}`}
                </TruncatedText>
              ) : null}
            </span>
            <span className="flex shrink-0 items-center gap-tight">
              <ShortcutRowKeys
                row={row}
                isOverridden={Object.hasOwn(overrides, row.first)}
                recorder={recorder}
              />
            </span>
          </li>
        ))}
        {isHoldShown ? (
          <li className="flex items-center justify-between gap-default text-meta">
            <span className="flex min-w-0 flex-1 flex-col">
              <TruncatedText className="text-muted-foreground">
                {HOLD_TO_TALK_ROW.label}
              </TruncatedText>
              <span className="text-faint-foreground">{HOLD_TO_TALK_ROW.hint}</span>
              <span className="text-faint-foreground">{HOLD_TO_TALK_ROW.hintPath}</span>
            </span>
            <span className="flex shrink-0 items-center gap-tight">
              <KeyHint keys={HOLD_TO_TALK_ROW.keys} />
            </span>
          </li>
        ) : null}
      </ul>
    </Band>
  );
};
