type Props = {
  readonly value: string;
  readonly tail: RegExp;
};

const HEAD_FLOOR_CHARS = 8;

const FOLDER_END = /[\\/]$/;

export const MiddleText = ({ value, tail }: Props) => {
  const at = value.search(tail);
  if (at <= 0) {
    return (
      <span data-middle-head="" className="min-w-0 truncate">
        {value}
      </span>
    );
  }
  const head = value.slice(0, at);
  const headFloor = FOLDER_END.test(head) ? 0 : Math.min(at, HEAD_FLOOR_CHARS);
  return (
    <span className="flex h-[1lh] min-w-0 max-w-full flex-wrap overflow-hidden">
      <span className="sr-only">{value}</span>
      <span
        data-middle-cut=""
        className="flex min-w-0 grow-[99999] select-none"
        style={{ flexBasis: `${headFloor + value.length - at}ch` }}
      >
        <span aria-hidden data-middle-head="" className="truncate">
          {head}
        </span>
        <span aria-hidden className="shrink-0 whitespace-pre">
          {value.slice(at)}
        </span>
      </span>
      <span
        aria-hidden
        data-whole={value}
        className="-order-1 w-0 min-w-0 flex-1 truncate before:content-[attr(data-whole)]"
      />
    </span>
  );
};
