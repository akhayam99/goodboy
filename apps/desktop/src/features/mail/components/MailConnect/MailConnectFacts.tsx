const FACTS = [
  {
    title: 'What it does',
    lines: [
      'Reads your inbox and your sent mail.',
      'Keeps the password in your system password store.',
      'Puts a draft in your mailbox when you ask.',
    ],
  },
  {
    title: 'What it never does',
    lines: [
      'Send, move, flag or delete a mail.',
      'Load remote images or open attachments.',
      'Open a link without asking you.',
    ],
  },
] as const;

export const MailConnectFacts = () => (
  <div className="grid grid-cols-2 gap-default @max-[560px]:grid-cols-1">
    {FACTS.map((group) => (
      <section key={group.title} className="flex min-w-0 flex-col gap-tight">
        <h3 className="text-meta text-faint-foreground">{group.title}</h3>
        <ul className="flex flex-col gap-1">
          {group.lines.map((line) => (
            <li key={line} className="text-ui text-muted-foreground">
              {line}
            </li>
          ))}
        </ul>
      </section>
    ))}
  </div>
);
