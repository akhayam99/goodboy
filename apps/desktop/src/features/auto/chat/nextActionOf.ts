import {
  browserAskOf,
  parseAutoDelegationRole,
  type AutoDelegationRole,
  type BrowserAsk,
} from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { taskTitleOf } from '../taskTitleOf';
import { browserStartLabelOf } from './browserStartWords';
import type { DelegationCardModel } from './delegationCardOf';
import { proposalWordsOf, type ProposalWords } from './proposalWordsOf';
import { isJsonRecord, listField, recordField, textField } from './readJson';
import { readableTaskOf } from './readableTaskOf';

export type NextActionChoice = Readonly<{
  key: string;
  label: string;
  role: AutoDelegationRole | null;
}>;

export type NextAction = Readonly<{
  delegationId: string;
  words: ProposalWords;
  choices: ReadonlyArray<NextActionChoice>;
  browser: BrowserAsk | null;
}>;

type Params = {
  readonly view: AutoTreeView;
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
};

type TextParams = {
  readonly text: string;
};

const MAX_CHOICES = 3;

const primaryLabelOf = ({ view, delegation, card }: Params): string => {
  const row =
    delegation.reviseOf === null
      ? undefined
      : view.artifacts.find((candidate) => candidate.artifact.artifactId === delegation.reviseOf);
  return row === undefined
    ? `Start ${card.roleLabel.toLowerCase()}`
    : `Revise ${row.title} to v${row.revision + 1}`;
};

const alternativesOf = ({
  delegation,
}: Pick<Params, 'delegation'>): ReadonlyArray<NextActionChoice> =>
  listField({ source: delegation.request, key: 'alternatives' }).flatMap(
    (raw, index): ReadonlyArray<NextActionChoice> => {
      const label = textField({ source: raw, key: 'label' });
      const role = isJsonRecord(raw) ? parseAutoDelegationRole({ role: raw['role'] }) : null;
      return label === null || role === null ? [] : [{ key: `alternative-${index}`, label, role }];
    },
  );

const proposalOf = ({ view, delegation, card }: Params): ProposalWords => {
  const { request } = delegation;
  const readable = ({ text }: TextParams): string =>
    readableTaskOf({ text, artifacts: view.artifacts });
  const goal = textField({ source: request, key: 'goal' });
  const now = textField({
    source: recordField({ source: request, key: 'continueWith' }),
    key: 'text',
  });
  return proposalWordsOf({
    goal: goal === null ? null : readable({ text: goal }),
    outline: listField({ source: request, key: 'outline' })
      .filter((entry): entry is string => typeof entry === 'string')
      .map((text) => readable({ text })),
    task: readable({ text: now ?? card.task ?? '' }),
    earlier: now === null || card.task === null ? null : readable({ text: card.task }),
    doneWhen: textField({ source: request, key: 'doneWhen' }),
    fallback: taskTitleOf({ request }) ?? card.roleLabel,
  });
};

export const nextActionOf = ({ view, delegation, card }: Params): NextAction => {
  const browser = browserAskOf({ request: delegation.request });
  return {
    delegationId: delegation.id,
    words: proposalOf({ view, delegation, card }),
    choices:
      browser === null
        ? [
            { key: 'primary', label: primaryLabelOf({ view, delegation, card }), role: null },
            ...alternativesOf({ delegation }),
          ].slice(0, MAX_CHOICES)
        : [
            {
              key: 'primary',
              label: browserStartLabelOf({ ...browser, hasTab: false }),
              role: null,
            },
          ],
    browser,
  };
};

type MessageParams = {
  readonly choice: NextActionChoice;
  readonly hint: string;
};

export const nextStepMessageOf = ({ choice, hint }: MessageParams): string => {
  const head = `Next step: ${choice.role ?? 'other'}`;
  const note = hint.trim();
  return note === '' ? head : `${head}\n${note}`;
};
