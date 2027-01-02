import { useEffect, type ReactNode } from 'react';
import {
  Button,
  CardAction,
  Eyebrow,
  GhostActionButton,
  ICON_SIZE,
  IconButton,
  Listbox,
  MenuTriggerButton,
  Switch,
} from '@goodboy/ui';
import { Ellipsis, RefreshCw, Star } from '@goodboy/ui/icons';
import { applyDocumentMaterial, type Material } from '../../../../../../shared/lib/material';
import { applyDocumentTheme, type Theme } from '../../../../../../shared/lib/theme';

type Props = {
  readonly theme: Theme;
  readonly material: Material;
};

type State = 'idle' | 'busy' | 'disabled';

type CellParams = {
  readonly state: State;
};

type Row = {
  readonly name: string;
  readonly cell: (params: CellParams) => ReactNode;
};

const STATES = ['idle', 'busy', 'disabled'] as const satisfies ReadonlyArray<State>;

const PROJECTS = [
  { value: 'ledger-core', label: 'ledger-core' },
  { value: 'notify-relay', label: 'notify-relay' },
];

const ROWS: ReadonlyArray<Row> = [
  {
    name: 'Button primary',
    cell: ({ state }) => (
      <Button isBusy={state === 'busy'} busyLabel="Pushing" disabled={state === 'disabled'}>
        Push
      </Button>
    ),
  },
  {
    name: 'Button danger',
    cell: ({ state }) => (
      <Button
        variant="danger"
        isBusy={state === 'busy'}
        busyLabel="Removing"
        disabled={state === 'disabled'}
      >
        Remove
      </Button>
    ),
  },
  {
    name: 'Button secondary',
    cell: ({ state }) => (
      <Button
        variant="secondary"
        isBusy={state === 'busy'}
        busyLabel="Pulling"
        disabled={state === 'disabled'}
      >
        Pull
      </Button>
    ),
  },
  {
    name: 'Button ghost',
    cell: ({ state }) => (
      <Button
        variant="ghost"
        isBusy={state === 'busy'}
        busyLabel="Checking"
        disabled={state === 'disabled'}
      >
        Check again
      </Button>
    ),
  },
  {
    name: 'Button quiet',
    cell: ({ state }) => (
      <Button
        variant="quiet"
        isBusy={state === 'busy'}
        busyLabel="Undoing"
        disabled={state === 'disabled'}
      >
        Undo
      </Button>
    ),
  },
  {
    name: 'IconButton',
    cell: ({ state }) => (
      <IconButton
        icon={RefreshCw}
        label="Check now"
        busy={state === 'busy'}
        disabled={state === 'disabled'}
      />
    ),
  },
  {
    name: 'GhostActionButton',
    cell: ({ state }) => (
      <GhostActionButton
        icon={RefreshCw}
        label="Refresh"
        busyLabel="Refreshing"
        isBusy={state === 'busy'}
        disabled={state === 'disabled'}
        onClick={() => undefined}
      />
    ),
  },
  {
    name: 'CardAction',
    cell: ({ state }) => (
      <CardAction
        icon={Star}
        label="Pin"
        isBusy={state === 'busy'}
        disabled={state === 'disabled'}
        onClick={() => undefined}
      />
    ),
  },
  {
    name: 'Switch',
    cell: ({ state }) => (
      <Switch
        ariaLabel="Allow phone pairing"
        label="Allow pairing"
        checked
        isBusy={state === 'busy'}
        disabled={state === 'disabled'}
        onChange={() => undefined}
      />
    ),
  },
  {
    name: 'Listbox',
    cell: ({ state }) => (
      <Listbox
        ariaLabel="Project"
        value="ledger-core"
        options={PROJECTS}
        isBusy={state === 'busy'}
        disabled={state === 'disabled'}
        onChange={() => undefined}
      />
    ),
  },
  {
    name: 'MenuTriggerButton',
    cell: ({ state }) => (
      <span inert className="inline-flex">
        <MenuTriggerButton
          label="More actions"
          isOpen={false}
          isBusy={state === 'busy'}
          disabled={state === 'disabled'}
          onClick={() => undefined}
        >
          <Ellipsis size={ICON_SIZE.row} aria-hidden />
        </MenuTriggerButton>
      </span>
    ),
  },
];

export const BusyControlsScene = ({ theme, material }: Props) => {
  useEffect(() => {
    applyDocumentTheme({ theme });
    applyDocumentMaterial({ material });
    return () => applyDocumentMaterial({ material: 'solid' });
  }, [theme, material]);

  return (
    <main className="flex h-screen w-full flex-col gap-6 overflow-hidden bg-background p-6 text-foreground">
      <div className="grid grid-cols-[12rem_repeat(3,12rem)] items-center gap-4">
        <span />
        {STATES.map((state) => (
          <Eyebrow key={state} label={state} />
        ))}
        {ROWS.map(({ name, cell }) => (
          <section
            key={name}
            aria-label={name}
            className="col-span-4 grid grid-cols-subgrid items-center"
          >
            <span className="text-meta text-muted-foreground">{name}</span>
            {STATES.map((state) => (
              <span key={state} className="flex items-center">
                {cell({ state })}
              </span>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
};
