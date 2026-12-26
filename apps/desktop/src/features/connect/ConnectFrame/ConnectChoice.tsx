import { Listbox } from '@goodboy/ui';

type ChoiceOption = {
  readonly value: string;
  readonly label: string;
  readonly meta: string;
};

type Props = {
  readonly label: string;
  readonly noun: string;
  readonly options: ReadonlyArray<ChoiceOption>;
  readonly onChoose: (value: string) => void;
};

export const ConnectChoice = ({ label, noun, options, onChoose }: Props) => (
  <div className="flex min-w-0 max-w-[var(--form)] flex-col">
    <Listbox
      ariaLabel={label}
      placeholder={options.length === 0 ? `No ${noun}s` : `Choose a ${noun}`}
      searchable
      noun={noun}
      value={null}
      options={[...options]}
      onChange={onChoose}
    />
  </div>
);
