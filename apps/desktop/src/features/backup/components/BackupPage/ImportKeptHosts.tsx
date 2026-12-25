import type { ImportPreview } from '@goodboy/types';

const PROVIDER_LABEL: Readonly<Record<string, string>> = {
  gitlab: 'GitLab',
  jira: 'Jira',
};

type Props = {
  readonly hosts: ImportPreview['keptHosts'];
};

export const ImportKeptHosts = ({ hosts }: Props) => {
  const named = hosts.filter((host) => host.importedHost !== '');
  if (named.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-col gap-1 text-meta text-foreground">
      {named.map((host) => (
        <li
          key={`${host.workspaceName}:${host.provider}:${host.importedHost}`}
          className="break-all"
        >
          {PROVIDER_LABEL[host.provider] ?? host.provider} in {host.workspaceName} stays on{' '}
          {host.keptHost === '' ? 'its present site' : host.keptHost}. This file names{' '}
          {host.importedHost}, and your saved token never moves to another site.
        </li>
      ))}
    </ul>
  );
};
