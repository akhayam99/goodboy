import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { ghAccountProof } from '../../integrations/github/signIn';
import { checkKeyOf } from '../checkKeyOf';
import { CONNECT_SOURCES } from '../connectSources';
import { githubProofOf } from '../githubProofOf';
import { TokenConnect } from '../TokenConnect';
import type { ToolConnectProps } from '../toolConnectProps';

type Props = Omit<ToolConnectProps, 'workspaceId'> & {
  readonly workspaceId: WorkspaceId | null;
  readonly repo: string | null;
};

export const GithubTokenConnect = ({
  workspaceId,
  repo,
  need,
  why,
  hasHead,
  isFlat,
  shouldTakeFocus,
  onDone,
  onClose,
}: Props) => {
  const setGithubToken = useAppStore((state) => state.setGithubToken);
  const source = CONNECT_SOURCES.github;
  const { rights } = source[need];

  return (
    <TokenConnect
      tool="github"
      owner="github"
      words={{
        label: 'GitHub',
        noun: 'token',
        place: 'github.com',
        getTitle: 'Create a token in GitHub',
        getHelp: 'Pick the classic kind, with these rights.',
        gotTitle: 'Token created',
        openLabel: 'Open GitHub',
        weakTitle: "This token can't push or open pull requests",
        weakHelp: 'GitHub asks for repo.',
        weakOpenLabel: 'Open GitHub with repo',
        deniedHelp: 'GitHub asks for repo.',
        notFoundHelp: 'GitHub gave no account for it.',
        chooseTitle: '',
        chooseHelp: null,
      }}
      rights={rights}
      pageUrl={`${source.pageUrl}?scopes=${rights.map((right) => right.id).join(',')}&description=Goodboy`}
      endedTitle={null}
      previous={null}
      why={why}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      isElsewhere={false}
      check={async ({ key }) => {
        const { secret } = checkKeyOf({ key });
        const found = await ghAccountProof({ workspaceId, token: secret, repo });
        return githubProofOf({ found, repo, need: 'write' });
      }}
      save={async ({ key }) => {
        if (key.kind === 'typed') {
          await setGithubToken({ token: key.secret, workspaceId });
        }
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
};
