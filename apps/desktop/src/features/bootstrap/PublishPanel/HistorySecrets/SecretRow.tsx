import { Checkbox } from '@goodboy/ui';
import type { HistorySecret } from '../../../../shared/lib/folderPublish/publishPlan';
import { SecretVersionRow } from './SecretVersionRow';

type Props = {
  readonly rootPath: string;
  readonly secret: HistorySecret;
  readonly isTicked: boolean;
  readonly isDisabled: boolean;
  readonly onToggle: () => void;
};

const LABEL = 'No secret in it';

export const SecretRow = ({ rootPath, secret, isTicked, isDisabled, onToggle }: Props) => (
  <li className="flex min-w-0 flex-col gap-1 px-2 py-1 text-meta text-muted-foreground">
    <div className="flex min-w-0 flex-wrap items-center gap-tight">
      <span className="min-w-0 flex-1 break-all text-code text-foreground">{secret.path}</span>
      <Checkbox
        label={LABEL}
        ariaLabel={`${LABEL}: ${secret.path}`}
        checked={isTicked}
        disabled={isDisabled}
        onChange={onToggle}
      />
    </div>
    <ul className="flex min-w-0 flex-col gap-1">
      {secret.versions.map((version) => (
        <SecretVersionRow
          key={version.blob}
          rootPath={rootPath}
          path={secret.path}
          version={version}
        />
      ))}
    </ul>
  </li>
);
