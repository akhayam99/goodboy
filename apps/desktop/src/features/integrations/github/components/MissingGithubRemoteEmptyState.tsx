import { IntegrationConnectPanel } from '../../components/IntegrationConnectPanel';

type Props = {
  readonly compact?: boolean;
  readonly wrapped?: boolean;
};

export const MissingGithubRemoteEmptyState = ({ compact = false, wrapped = true }: Props) => {
  const panel = (
    <IntegrationConnectPanel
      provider="github"
      description="Not on GitHub yet. Publish from the git pill to review pull requests."
      headingLevel={compact ? undefined : 2}
    >
      <p className="text-meta text-muted-foreground">
        Publishing creates the repository and pushes main. Nothing else is sent.
      </p>
    </IntegrationConnectPanel>
  );

  if (!wrapped) {
    return panel;
  }

  return (
    <div className={compact ? 'flex justify-center py-inset' : 'flex justify-center'}>{panel}</div>
  );
};
