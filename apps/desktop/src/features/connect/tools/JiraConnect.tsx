import { useState } from 'react';
import { pluralize } from '../../../shared/utils/pluralize';
import { configFromJiraUser } from '../../../store/slices/integrations/configFromJiraUser';
import {
  jiraListProjects,
  jiraValidateConnection,
  type JiraProject,
  type JiraUser,
} from '../../integrations/jira/client';
import { checkKeyOf } from '../checkKeyOf';
import { ConnectChoice } from '../ConnectFrame/ConnectChoice';
import { ConnectTextField } from '../ConnectFrame/ConnectTextField';
import type { ConnectProof } from '../connectProof';
import { CONNECT_SOURCES } from '../connectSources';
import { hostNameOf } from '../hostNameOf';
import { useHostField } from '../hooks/useHostField';
import { useToolConnect } from '../hooks/useToolConnect';
import { savedJiraPlaceOf } from '../savedJiraPlaceOf';
import { TokenConnect } from '../TokenConnect';
import type { ToolConnectProps } from '../toolConnectProps';

type JiraProof = ConnectProof & {
  readonly site: string;
  readonly email: string;
  readonly user: JiraUser;
  readonly projects: ReadonlyArray<JiraProject>;
  readonly projectKey: string | null;
};

type PickParams = {
  readonly projects: ReadonlyArray<JiraProject>;
  readonly heldKey: string | null;
};

const LABEL = 'Jira';

const pickedProjectOf = ({ projects, heldKey }: PickParams): string | null => {
  if (heldKey !== null && projects.some((project) => project.key === heldKey)) {
    return heldKey;
  }
  const [only] = projects;
  return projects.length === 1 && only !== undefined ? only.key : null;
};

export const JiraConnect = ({
  workspaceId,
  why,
  hasHead,
  isFlat,
  shouldTakeFocus,
  onDone,
  onClose,
}: ToolConnectProps) => {
  const connect = useToolConnect({ workspaceId, tool: 'jira', label: LABEL, noun: 'token' });
  const held = connect.held?.provider === 'jira' ? connect.held : null;
  const siteField = useHostField({ initial: held?.config.siteUrl ?? '' });
  const [isSiteKnown, setIsSiteKnown] = useState(false);
  const [emailText, setEmailText] = useState(held?.config.email ?? '');
  const site = siteField.host ?? '';
  const email = emailText.trim();
  const source = CONNECT_SOURCES.jira;

  return (
    <TokenConnect<JiraProof>
      tool="jira"
      owner="atlassian"
      words={{
        label: LABEL,
        noun: 'token',
        place: site === '' ? 'Jira Cloud' : hostNameOf({ url: site }),
        getTitle: 'Create a token in Atlassian',
        getHelp: 'Press Create API token, the one without scopes.',
        gotTitle: 'Token created',
        openLabel: 'Open Atlassian',
        weakTitle: "This token can't read Jira",
        weakHelp: 'It does what your account can do.',
        weakOpenLabel: 'Open Atlassian',
        deniedHelp: 'Your account has no access to this site.',
        notFoundHelp: 'No Jira answers at this address.',
        emptyHelp: 'Ask who runs Jira for access to a project.',
        chooseTitle: 'Which project?',
        chooseHelp: 'Its issues become tasks.',
      }}
      rights={source.read.rights}
      pageUrl={source.pageUrl}
      endedTitle={connect.endedTitle}
      previous={
        held?.config.accountId === undefined
          ? null
          : {
              key: held.config.accountId,
              name: held.config.displayName ?? held.config.email,
              credentialId: held.credentialId,
            }
      }
      why={why}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      isElsewhere={connect.isElsewhere}
      fieldsKey={`${site} ${email}`}
      hasFields={site !== '' && email.includes('@')}
      hasSettledFields={siteField.isSettled && email.includes('@')}
      onSettleFields={siteField.settle}
      onPickSaved={async (credential) => {
        const place = await savedJiraPlaceOf({ credential });
        siteField.fill({ text: place.site });
        setIsSiteKnown(place.site !== '');
        setEmailText(place.email);
      }}
      fieldsOf={({ isLocked, isSaved, onEnter }) => (
        <>
          <ConnectTextField
            label="Site"
            placeholder="acme.atlassian.net"
            value={siteField.text}
            isLocked={isLocked || (isSaved && isSiteKnown)}
            shouldFocus={site === ''}
            onType={siteField.type}
            onEnter={onEnter}
          />
          <ConnectTextField
            label="Email"
            type="email"
            placeholder="you@acme.com"
            value={emailText}
            isLocked={isLocked}
            onType={setEmailText}
            onEnter={onEnter}
          />
        </>
      )}
      isEmpty={({ proof }) => proof.projects.length === 0}
      isChoiceOpen={({ proof }) => proof.projectKey === null}
      choiceOf={({ proof, onChoose }) => (
        <ConnectChoice
          label="Jira project"
          noun="project"
          options={proof.projects.map((project) => ({
            value: project.key,
            label: project.name,
            meta: project.key,
          }))}
          onChoose={(projectKey) =>
            onChoose({
              proof: {
                ...proof,
                projectKey,
                where: `${hostNameOf({ url: proof.site })} · ${projectKey}`,
              },
            })
          }
        />
      )}
      check={async ({ key }) => {
        const { credentialId, secret } = checkKeyOf({ key });
        const params = { credentialId, siteUrl: site, email, apiToken: secret };
        const user = await jiraValidateConnection(params);
        const projects = await jiraListProjects(params);
        const projectKey = pickedProjectOf({ projects, heldKey: held?.config.projectKey ?? null });
        const host = hostNameOf({ url: site });
        return {
          who: user.displayName,
          name: user.displayName,
          where: projectKey === null ? host : `${host} · ${projectKey}`,
          accountKey: user.accountId,
          facts: [
            { isAllowed: projects.length > 0, text: pluralize(projects.length, 'project') },
            { isAllowed: true, text: 'Can do what you can do in Jira' },
          ],
          items: [],
          endsAt: null,
          isEnough: true,
          canRead: true,
          site,
          email,
          user,
          projects,
          projectKey,
        };
      }}
      save={async ({ key, proof }) => {
        const { user, projectKey } = proof;
        if (projectKey === null) {
          throw new Error('Pick a project first.');
        }
        await connect.save({
          key,
          isSameAccount: held?.config.accountId === user.accountId,
          label: user.displayName,
          account: proof.email,
          config: {
            ...configFromJiraUser({ user }),
            siteUrl: proof.site,
            email: proof.email,
            projectKey,
          },
        });
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
};
