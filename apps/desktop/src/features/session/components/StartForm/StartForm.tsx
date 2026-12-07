import { Fragment, type ReactNode } from 'react';
import { StartFailure } from './StartFailure';
import type { StartSettingItem } from './startSettingsOf';

export type StartFieldSlots = {
  readonly footerStart: ReactNode;
  readonly model: ReactNode;
  readonly actions: ReactNode;
};

type Props = {
  readonly plan: ReactNode;
  readonly hint: string | null;
  readonly isRouteHint?: boolean;
  readonly settings: ReadonlyArray<StartSettingItem>;
  readonly model: ReactNode;
  readonly note: string | null;
  readonly blocked?: string | null;
  readonly error: string | null;
  readonly field: (slots: StartFieldSlots) => ReactNode;
  readonly children: ReactNode;
};

export const StartForm = ({
  plan,
  hint,
  isRouteHint = false,
  settings,
  model,
  note,
  blocked = null,
  error,
  field,
  children,
}: Props) => {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {plan}
      {field({
        footerStart: settings.map((item) => <Fragment key={item.key}>{item.node}</Fragment>),
        model,
        actions: children,
      })}
      {blocked === null ? null : (
        <p role="status" className="text-meta text-muted-foreground">
          {blocked}
        </p>
      )}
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
