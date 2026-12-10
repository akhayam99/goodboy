import { providerFlags } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { Band, EmptyLine, RefreshIconButton, SkeletonRow } from '@goodboy/ui';
import { McpServerRow } from './McpServerRow';
import { useMcpStatus } from './useMcpStatus';

type Props = {
  readonly providerId: ProviderId;
  readonly label: string;
  readonly repoPath: string;
};

const FALLBACK_LINE = "The server list couldn't be read.";

const REASON_LINE: Record<string, string> = {
  no_folder: 'The repository folder is missing.',
  timed_out: "The server list didn't answer in time.",
};

type ReasonParams = {
  readonly cliName: string;
  readonly reason: string;
};

const reasonLine = ({ cliName, reason }: ReasonParams): string =>
  reason === 'not_installed'
    ? `The ${cliName} CLI isn't installed.`
    : (REASON_LINE[reason] ?? FALLBACK_LINE);

export const McpRepoBand = ({ providerId, label, repoPath }: Props) => {
  const { hasMcpPluginServers, mcpCliName } = providerFlags({ id: providerId });
  const cliName = mcpCliName ?? 'provider';
  const { status, isLoading, reload } = useMcpStatus({ providerId, repoPath });
  const hasPlugin = status?.servers.some((server) => !server.canLogin) === true;
  return (
    <Band
      variant="card"
      label={label}
      ariaLabel={label}
      action={
        <RefreshIconButton label={`Refresh ${label}`} onClick={reload} isLoading={isLoading} />
      }
    >
      {status === null && isLoading ? <SkeletonRow label="Reading servers" /> : null}
      {status?.reason != null ? (
        <EmptyLine>{reasonLine({ cliName, reason: status.reason })}</EmptyLine>
      ) : null}
      {status?.reason === null && status.servers.length === 0 ? (
        <EmptyLine>{`No servers are set up in ${cliName}.`}</EmptyLine>
      ) : null}
      {status?.servers.map((server) => (
        <McpServerRow
          key={server.name}
          providerId={providerId}
          repoPath={repoPath}
          server={server}
        />
      ))}
      {hasMcpPluginServers && hasPlugin ? (
        <p className="text-meta text-muted-foreground">
          Marketplace plugin servers can't sign in with mcp login. Add them to your Cursor mcp.json
          first.
        </p>
      ) : null}
    </Band>
  );
};
