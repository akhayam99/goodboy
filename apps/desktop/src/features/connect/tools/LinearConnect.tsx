import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { linearKeyProof, type LinearKeyProof } from '../../integrations/linear/linearKeyProof';
import { configFromLinearViewer } from '../../../store/slices/integrations/configFromLinearViewer';
import { checkKeyOf } from '../checkKeyOf';
import type { ConnectProof } from '../connectProof';
import { CONNECT_SOURCES } from '../connectSources';
import { useToolConnect } from '../hooks/useToolConnect';
import { TokenConnect } from '../TokenConnect';
import type { ToolConnectProps } from '../toolConnectProps';

type LinearProof = ConnectProof & {
  readonly found: LinearKeyProof;
};

const LABEL = 'Linear';
const FIELD_ID = 'linear-api-key';

export const LinearConnect = ({
  workspaceId,
  need: firstNeed,
  why,
  hasHead,
  isFlat,
  shouldTakeFocus,
  onDone,
  onClose,
}: ToolConnectProps) => {
  const connect = useToolConnect({ workspaceId, tool: 'linear', label: LABEL, noun: 'key' });
  const held = connect.held?.provider === 'linear' ? connect.held : null;
  const [need, setNeed] = useState(firstNeed);
  const source = CONNECT_SOURCES.linear;

  return (
    <TokenConnect<LinearProof>
      tool="linear"
      owner="linear"
      fieldId={FIELD_ID}
      words={{
        label: LABEL,
        noun: 'key',
        place: 'linear.app',
        getTitle: 'Create a key in Linear',
        getHelp:
          need === 'write'
            ? 'Name it Goodboy, tick Read and Write.'
            : 'Name it Goodboy, tick Read.',
        gotTitle: 'Key created',
        openLabel: 'Open Linear',
        weakTitle: "This key can't reply",
        weakHelp: 'Linear asks for Write.',
        weakOpenLabel: 'Open Linear',
        deniedHelp: 'Linear asks for Read.',
        notFoundHelp: 'Linear found no workspace for it.',
        chooseTitle: '',
        chooseHelp: null,
      }}
      rights={source[need].rights}
      pageUrl={source.pageUrl}
      endedTitle={connect.endedTitle}
      previous={
        held === null
          ? null
          : {
              key: held.config.viewerUserId,
              name: held.config.viewerName,
              credentialId: held.credentialId,
            }
      }
      why={why}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      isElsewhere={connect.isElsewhere}
      more={
        need === 'read' ? (
          <Button size="sm" variant="quiet" onClick={() => setNeed('write')}>
            Let it reply too
          </Button>
        ) : null
      }
      check={async ({ key }) => {
        const { credentialId, secret } = checkKeyOf({ key });
        const found = await linearKeyProof({ credentialId, token: secret });
        const { viewer, issues } = found;
        return {
          who: viewer.name,
          name: viewer.name,
          where: `linear.app/${viewer.organization.urlKey}`,
          accountKey: viewer.id,
          facts: [
            { isAllowed: true, text: 'Can read issues and comments' },
            { isAllowed: false, text: "Linear doesn't say if this key can write" },
          ],
          items: issues.map(({ identifier, title }) => ({ id: identifier, title })),
          endsAt: null,
          isEnough: true,
          canRead: true,
          found,
        };
      }}
      save={({ key, proof }) => {
        const { viewer } = proof.found;
        return connect.save({
          key,
          isSameAccount: held?.config.viewerUserId === viewer.id,
          label: viewer.name,
          account: `linear.app/${viewer.organization.urlKey}`,
          config: configFromLinearViewer(viewer),
        });
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
};
