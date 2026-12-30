import { SLACK_CHOICES, type SlackChoice } from '../../../integrations/slack/connect/slackChoices';
import { SlackSwitchRow } from '../../../integrations/slack/connect/SlackSwitchRow';

type Props = {
  readonly chosen: ReadonlySet<SlackChoice>;
  readonly onChoose: (chosen: ReadonlySet<SlackChoice>) => void;
};

export const SlackChoices = ({ chosen, onChoose }: Props) => (
  <div className="flex min-w-0 max-w-[var(--form)] flex-col gap-tight">
    {SLACK_CHOICES.map(({ id, title, help }) => (
      <SlackSwitchRow
        key={id}
        title={title}
        help={help}
        isOn={chosen.has(id)}
        onChange={(isOn) =>
          onChoose(new Set(isOn ? [...chosen, id] : [...chosen].filter((other) => other !== id)))
        }
      />
    ))}
    <p className="text-meta text-faint-foreground">
      Public channels, replies and reactions are always in.
    </p>
  </div>
);
