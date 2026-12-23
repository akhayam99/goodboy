import { useEffect, useRef } from 'react';
import { EmptyLine, SkeletonRow } from '@goodboy/ui';
import { passkeyLabels } from '../../../passkeyLabels';
import type { BrowserPasskeys, BrowserSiteRecords } from '../../../types';
import { PasskeyRow } from './PasskeyRow';
import { SiteDataRow } from './SiteDataRow';

type Props = {
  readonly siteRecords: BrowserSiteRecords;
  readonly passkeys: BrowserPasskeys;
  readonly readKey: string | null;
};

const SETTINGS_LINE = 'To clear every site, use Clear every site in the page menu.';

export const SiteDataPanel = ({ siteRecords, passkeys, readKey }: Props) => {
  const read = useRef(siteRecords.read);
  read.current = siteRecords.read;
  const readPasskeys = useRef(passkeys.read);
  readPasskeys.current = passkeys.read;

  useEffect(() => {
    read.current();
    readPasskeys.current();
  }, [readKey]);

  const records = siteRecords.records;
  const isLoading = records === null;
  const count = records?.length ?? 0;
  const labels = passkeyLabels({
    items: (passkeys.rows ?? []).map((passkey) => ({ ...passkey, name: passkey.account })),
  });
  const summary = isLoading
    ? 'Reading the sites of this workspace.'
    : `${count} ${count === 1 ? 'site keeps' : 'sites keep'} data in this workspace.`;

  return (
    <div data-site-data-panel="" className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 flex-col gap-1 px-default pt-default">
        <h2 className="text-ui text-foreground">Site data</h2>
        <p role="status" className="text-meta text-muted-foreground">
          {summary}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-1 p-2">
        {isLoading ? <SkeletonRow label="Loading the sites" /> : null}
        {records !== null && records.length === 0 ? (
          <EmptyLine className="px-2">No site keeps data in this workspace.</EmptyLine>
        ) : null}
        {(records ?? []).map((record) => (
          <SiteDataRow key={record.name} record={record} onClear={siteRecords.clear} />
        ))}
        <p className="px-2 py-2 text-meta text-faint-foreground">{SETTINGS_LINE}</p>
      </div>
      {passkeys.rows !== null && passkeys.rows.length > 0 ? (
        <>
          <div className="flex min-w-0 flex-col gap-1 px-default">
            <h2 className="text-ui text-foreground">Passkeys</h2>
            <p className="text-meta text-muted-foreground">
              Made in Goodboy on this Mac. Every workspace signs in with them.
            </p>
          </div>
          <div data-passkey-list="" className="flex min-w-0 flex-col gap-1 p-2">
            {passkeys.rows.map((passkey) => (
              <PasskeyRow
                key={passkey.credentialId}
                passkey={passkey}
                owner={labels.get(passkey.credentialId)?.owner ?? passkey.site}
                made={labels.get(passkey.credentialId)?.made ?? ''}
                onRemove={passkeys.remove}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
};
