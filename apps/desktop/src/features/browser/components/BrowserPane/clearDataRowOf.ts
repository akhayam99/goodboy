import type { MenuConfirm } from '@goodboy/ui';
import type { BrowserDataScope } from '../../types';

type Params = {
  readonly host: string | null;
  readonly extraHosts: ReadonlyArray<string>;
  readonly workspace: string;
  readonly isWholeStore: boolean;
  readonly clear: (params: ScopeParams) => void;
};

type ScopeParams = {
  readonly scope: BrowserDataScope;
};

export type ClearDataRow = {
  readonly label: string;
  readonly confirm: MenuConfirm;
  readonly onSelect: () => void;
};

export type ClearDataRows = {
  readonly site: ClearDataRow | null;
  readonly everything: ClearDataRow;
};

const WIPE = 'Cookies, storage and cache go.';
const LOSS = 'Open tabs close and reopen, so unsaved form text is lost.';

export const clearDataRowOf = ({
  host,
  extraHosts,
  workspace,
  isWholeStore,
  clear,
}: Params): ClearDataRows => {
  const everythingLabel = `Clear every site in ${workspace}`;
  const everything: ClearDataRow = {
    label: everythingLabel,
    onSelect: () => clear({ scope: 'everything' }),
    confirm: {
      role: 'danger',
      title: everythingLabel,
      description: `Signs you out of every site in ${workspace}.`,
      notes: [WIPE, LOSS],
      confirmLabel: everythingLabel,
    },
  };
  if (isWholeStore || host === null) {
    return { site: null, everything };
  }
  const siteLabel = `Clear data of ${host}`;
  return {
    everything,
    site: {
      label: siteLabel,
      onSelect: () => clear({ scope: 'site' }),
      confirm: {
        role: 'danger',
        title: siteLabel,
        description: 'Other sites keep their data.',
        confirmLabel: siteLabel,
        notes: [
          WIPE,
          ...(extraHosts.length === 0
            ? []
            : [
                `${host}, this site`,
                ...extraHosts.map((extra) => `${extra}, a sign-in this tab went through`),
              ]),
          LOSS,
        ],
      },
    },
  };
};
