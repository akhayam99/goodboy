import { Fragment, type KeyboardEvent, type ReactNode } from 'react';
import type { MenuEntry } from '@goodboy/ui';
import { StartFailure } from './StartFailure';
import { isWorkOnSetting } from './startFormKinds';
import type { StartSettingItem } from './startSettingsOf';
import type { StartWorkflowOffer } from './useStartWorkflowOffer';

export type StartFieldSlots = {
  readonly footerStart: ReactNode;
  readonly footerSettings: ReactNode;
  readonly model: ReactNode;
  readonly actions: ReactNode;
  readonly suggestion: ReactNode;
  readonly plus: ReadonlyArray<MenuEntry> | undefined;
  readonly onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
};

type Props = {
  readonly offer: StartWorkflowOffer;
  readonly hint: string | null;
  readonly isRouteHint?: boolean;
  readonly settings: ReadonlyArray<StartSettingItem>;
  readonly model: ReactNode;
  readonly held?: string | null;
  readonly note: string | null;
  readonly blocked?: string | null;
  readonly error: string | null;
  readonly field: (slots: StartFieldSlots) => ReactNode;
  readonly children: ReactNode;
};

export const StartForm = ({
  offer,
  hint,
  isRouteHint = false,
  settings,
  model,
  held = null,
  note,
  blocked = null,
  error,
  field,
  children,
}: Props) => {
  return (
    <div className="flex min-w-0 flex-col gap-default">
      {field({
        footerStart: settings
          .filter((item) => isWorkOnSetting({ key: item.key }))
          .map((item) => <Fragment key={item.key}>{item.node}</Fragment>),
        footerSettings: settings
          .filter((item) => !isWorkOnSetting({ key: item.key }))
          .map((item) => <Fragment key={item.key}>{item.node}</Fragment>),
        model,
        actions: children,
        suggestion: offer.suggestion,
        plus: offer.plus,
        onKeyDown: offer.onKeyDown,
      })}
      {blocked === null ? null : (
        <p role="status" className="text-meta text-muted-foreground">
          {blocked}
        </p>
      )}
      {held === null ? null : <p className="text-meta text-foreground">{held}</p>}
      {hint === null ? null : (
        <p
          className="text-meta text-muted-foreground"
          {...(isRouteHint && { 'data-run-route-line': '' })}
        >
          {hint}
        </p>
      )}
      {note === null ? null : <p className="text-meta text-muted-foreground">{note}</p>}
      {error === null ? null : <StartFailure error={error} />}
    </div>
  );
};
