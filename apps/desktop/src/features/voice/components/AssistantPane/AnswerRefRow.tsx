import { SelectableRow, StatusDot } from '@goodboy/ui';
import type { VoiceFocusRef } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { openFocusRef } from '../../openFocusRef';
import { refRowOf } from '../../refRowOf';

type Props = {
  readonly item: VoiceFocusRef;
};

export const AnswerRefRow = ({ item }: Props) => {
  const row = useAppStore(useShallow((state) => refRowOf({ ref: item, state, now: Date.now() })));
  const meta = [row.word, row.age].filter((part) => part !== '').join(' · ');
  return (
    <SelectableRow
      selected={false}
      ariaLabel={`Open ${item.label}`}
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
