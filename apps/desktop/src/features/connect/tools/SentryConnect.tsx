import {
  sentryListOrganizations,
  sentryListProjects,
  type SentryOrganizationSummary,
  type SentryProjectSummary,
} from '../../integrations/sentry/client';
import { checkKeyOf } from '../checkKeyOf';
import { ConnectChoice } from '../ConnectFrame/ConnectChoice';
import type { ConnectProof } from '../connectProof';
import { CONNECT_SOURCES } from '../connectSources';
import { useToolConnect } from '../hooks/useToolConnect';
import { TokenConnect } from '../TokenConnect';
import type { ToolConnectProps } from '../toolConnectProps';

type SentryPlace = {
  readonly org: SentryOrganizationSummary;
  readonly project: SentryProjectSummary;
};

type SentryProof = ConnectProof & {
  readonly places: ReadonlyArray<SentryPlace>;
  readonly picked: SentryPlace | null;
};

type PlaceParams = {
  readonly place: SentryPlace;
};

type PickParams = {
  readonly places: ReadonlyArray<SentryPlace>;
  readonly heldId: string | null;
};

const LABEL = 'Sentry';

const placeIdOf = ({ place }: PlaceParams): string => `${place.org.slug}/${place.project.slug}`;

const pickedPlaceOf = ({ places, heldId }: PickParams): SentryPlace | null => {
  const same = places.filter((place) => placeIdOf({ place }) === heldId)[0];
  if (same !== undefined) {
    return same;
  }
  return places.length === 1 ? (places[0] ?? null) : null;
};

export const SentryConnect = ({
  workspaceId,
  why,
  hasHead,
  isFlat,
  shouldTakeFocus,
  onDone,
  onClose,
}: ToolConnectProps) => {
  const connect = useToolConnect({ workspaceId, tool: 'sentry', label: LABEL, noun: 'token' });
  const held = connect.held?.provider === 'sentry' ? connect.held : null;
  const heldOrg = held?.config.org ?? null;
  const source = CONNECT_SOURCES.sentry;

  return (
    <TokenConnect<SentryProof>
      tool="sentry"
      owner="sentry"
      words={{
        label: LABEL,
        noun: 'token',
        place: 'sentry.io',
        getTitle: 'Create a personal token in Sentry',
        getHelp: 'Name it Goodboy and give it these three rights.',
        gotTitle: 'Token created',
        openLabel: 'Open Sentry',
        weakTitle: "This token can't read your organizations",
        weakHelp: 'Sentry asks for org:read, project:read and event:read.',
        weakOpenLabel: 'Open Sentry',
        deniedHelp: 'Sentry asks for org:read, project:read and event:read.',
        notFoundHelp: 'Sentry found no organization for it.',
        emptyHelp: 'Join a team that has a project in Sentry.',
        chooseTitle: 'Which project?',
        chooseHelp: 'Its unresolved issues become tasks.',
      }}
      rights={source.read.rights}
      canCopyRights
      pageUrl={source.pageUrl}
      endedTitle={connect.endedTitle}
      previous={
        held === null || heldOrg === null
          ? null
          : {
              key: heldOrg,
              name: held.config.orgName ?? heldOrg,
              credentialId: held.credentialId,
            }
      }
      why={why}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      isElsewhere={connect.isElsewhere}
      isEmpty={({ proof }) => proof.places.length === 0}
      isChoiceOpen={({ proof }) => proof.picked === null}
      choiceOf={({ proof, onChoose }) => (
        <ConnectChoice
          label="Sentry project"
          noun="project"
          options={proof.places.map((place) => ({
            value: placeIdOf({ place }),
            label: place.project.name,
            meta: place.org.name,
          }))}
          onChoose={(id) => {
            const picked = pickedPlaceOf({ places: proof.places, heldId: id });
            if (picked !== null) {
              onChoose({
                proof: {
                  ...proof,
                  picked,
                  who: picked.org.name,
                  where: placeIdOf({ place: picked }),
                },
              });
            }
          }}
        />
      )}
      check={async ({ key }) => {
        const { credentialId, secret } = checkKeyOf({ key });
        const orgs = await sentryListOrganizations({ credentialId, token: secret });
        const found = await Promise.all(
          orgs.map(async (org) => {
            const projects = await sentryListProjects({
              credentialId,
              token: secret,
              org: org.slug,
            });
            return projects.map((project) => ({ org, project }));
          }),
        );
        const places = found.flat();
        const picked = pickedPlaceOf({
          places,
          heldId: held === null ? null : `${held.config.org}/${held.config.project}`,
        });
        const org =
          picked?.org ?? orgs.filter((candidate) => candidate.slug === heldOrg)[0] ?? orgs[0];
        return {
          who: org?.name ?? 'Sentry',
          name: org?.name ?? 'Sentry',
          where: picked === null ? 'sentry.io' : placeIdOf({ place: picked }),
          accountKey: org?.slug ?? '',
          facts: [
            { isAllowed: true, text: 'Can read issues and their events' },
            { isAllowed: false, text: 'Never changes Sentry' },
          ],
          items: [],
          endsAt: null,
          isEnough: orgs.length > 0,
          canRead: orgs.length > 0,
          places,
          picked,
        };
      }}
      save={async ({ key, proof }) => {
        const { picked } = proof;
        if (picked === null) {
          throw new Error('Pick a project first.');
        }
        await connect.save({
          key,
          isSameAccount: heldOrg === picked.org.slug,
          label: picked.org.name,
          account: picked.org.slug,
          config: {
            org: picked.org.slug,
            project: picked.project.slug,
            projectName: picked.project.name,
            orgName: picked.org.name,
          },
        });
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
};
