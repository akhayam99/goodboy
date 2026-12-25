type Props = {
  readonly text: string;
};

export const ActText = ({ text }: Props) =>
  text.split('`').map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      <code key={index} className="break-all text-code">
        {part}
      </code>
    ),
  );
