import type { DrawnLine } from '../../commandText/commandLine';
import { CommandRow } from './CommandRow';

type Props = {
  readonly lines: ReadonlyArray<DrawnLine>;
};

export const CommandRows = ({ lines }: Props) => (
  <div className="flex min-w-0 flex-col">
    {lines.map((line, index) => (
      <CommandRow key={index} line={line} />
    ))}
  </div>
);
