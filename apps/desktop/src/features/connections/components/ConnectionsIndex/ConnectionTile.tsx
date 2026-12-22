import type { ReactNode } from 'react';
import { InteractiveRow, cn, tintClasses } from '@goodboy/ui';
import type { ConnectionState } from '../../model/connectionState';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import { StateWord } from './StateWord';

type Props = {
  readonly id: string;
  readonly glyph: ReactNode;
  readonly name: string;
  readonly state: ConnectionState;
  readonly onOpen: () => void;
  readonly children: ReactNode;
};

export const ConnectionTile = ({ id, glyph, name, state, onOpen, children }: Props) => (
  <ObjectMenuTrigger
    target={{ kind: 'item', facts: { name, openLabel: `Open ${name}`, onOpen } }}
    anchorKey={`connection:${id}`}
  >
    {(menu) => (
      <InteractiveRow
        label={`${name}, ${state.word}`}
        isSelected={false}
        onOpen={onOpen}
        radius="lg"
        menu={menu}
        dataAttributes={{ 'data-connection-tile': id }}
        frameClassName={cn(
          'border bg-subtle',
          state.tone === null ? 'border-border-soft' : tintClasses(state.tone).border,
        )}
        className="flex min-w-0 flex-col gap-tight p-default"
      >
        <span className="flex min-w-0 items-center gap-tight">
          {glyph}
          <span className="min-w-0 flex-1 truncate text-ui text-foreground">{name}</span>
          <StateWord state={state} />
        </span>
        <span className="flex min-w-0 flex-col gap-tight">{children}</span>
      </InteractiveRow>
    )}
  </ObjectMenuTrigger>
);
