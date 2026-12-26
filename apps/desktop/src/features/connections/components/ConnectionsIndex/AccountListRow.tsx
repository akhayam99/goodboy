import type { ReactNode } from 'react';
import { InteractiveRow } from '@goodboy/ui';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import type { ConnectionState } from '../../model/connectionState';
import { ToneWord } from '../ToneWord';

type Props = {
  readonly id: string;
  readonly glyph: ReactNode;
  readonly name: string;
  readonly detail: string;
  readonly state: ConnectionState;
  readonly usage?: ReactNode;
  readonly action?: ReactNode;
  readonly under?: ReactNode;
  readonly onOpen: () => void;
};

export const AccountListRow = ({
  id,
  glyph,
  name,
  detail,
  state,
  usage = null,
  action = null,
  under = null,
  onOpen,
}: Props) => (
  <li className="flex min-w-0 flex-col gap-tight">
    <ObjectMenuTrigger
      target={{ kind: 'item', facts: { name, openLabel: `Open ${name}`, onOpen } }}
      anchorKey={`connection:${id}`}
    >
      {(menu) => (
        <InteractiveRow
          label={`${name}, ${state.word}`}
          isSelected={false}
          onOpen={onOpen}
          menu={menu}
          dataAttributes={{ 'data-connection-row': id }}
          className="flex min-h-12 min-w-0 items-center gap-default px-2 py-1"
        >
          <span className="flex w-4 shrink-0 justify-center">{glyph}</span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-ui text-foreground">{name}</span>
            <span className="truncate text-meta text-muted-foreground">
              {state.note === null ? detail : `${detail} · ${state.note}`}
            </span>
          </span>
          <span className="hidden w-40 shrink-0 @[44rem]:flex">{usage}</span>
          <span className="flex w-36 shrink-0">
            <ToneWord word={state.word} tone={state.tone ?? state.wordTone} />
          </span>
          <span className="flex w-24 shrink-0 justify-end">{action}</span>
        </InteractiveRow>
      )}
    </ObjectMenuTrigger>
    {under === null ? null : (
      <div className="flex min-w-0 gap-default px-2 pb-2">
        <span aria-hidden className="w-4 shrink-0" />
        <div className="min-w-0 flex-1">{under}</div>
      </div>
    )}
  </li>
);
