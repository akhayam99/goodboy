import { SelectableRow, StatusDot } from '@goodboy/ui';
import type { VoiceFocusRef } from '@goodboy/types';
import { useRefRow } from '../../hooks/useRefRow';
import { openFocusRef } from '../../openFocusRef';

type Props = {
  readonly item: VoiceFocusRef;
  readonly isDated: boolean;
};

export const AnswerRefRow = ({ item, isDated }: Props) => {
  const row = useRefRow({ ref: item, isDated });
  const meta = [row.word, row.age].filter((part) => part !== '').join(' · ');
  return (
    <SelectableRow
      selected={false}
      ariaLabel={isDated && meta !== '' ? `Open ${item.label}, ${meta}` : `Open ${item.label}`}
      dataAttributes={{ 'data-assistant-ref': item.kind }}
      onClick={() => openFocusRef({ ref: item })}
      className="min-h-8 min-w-0 items-center gap-tight px-2"
    >
      {row.tone === null ? (
        <StatusDot tone="neutral" size="sm" isRing />
      ) : (
        <StatusDot tone={row.tone} size="sm" />
      )}
      <span className="min-w-0 flex-1 truncate text-ui text-foreground">{item.label}</span>
      {meta === '' ? null : (
        <span className="shrink-0 text-meta text-muted-foreground">{meta}</span>
      )}
    </SelectableRow>
  );
};
