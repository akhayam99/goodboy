const SITE_TOKENS =
  '[--site-canvas:#0a1120] [--site-surface:#0f192d] [--site-raised:#14213a] [--site-line:#1e2c47] [--site-line-strong:#2a3c5f] [--site-text:#e8eef8] [--site-text-muted:#93a4c2] [--site-text-faint:#62759a] [--site-accent:#34d3b5] [--site-accent-ink:#03241e] [--site-accent-wash:#0f3a3a]';

const NAV = ['Products', 'Pricing', 'Docs', 'Support'];

const STEPS = [
  { label: 'Cart', isDone: true },
  { label: 'Details', isDone: true },
  { label: 'Payment', isDone: false },
];

const ITEMS = [
  { name: 'Team plan', note: '5 seats, yearly', price: '$540.00', initials: 'TP' },
  { name: 'Priority support', note: 'Same day replies', price: '$60.00', initials: 'PS' },
];

const TOTALS = [
  { label: 'Subtotal', value: '$600.00' },
  { label: 'Tax (8%)', value: '$48.00' },
];

export const HeroDeskSite = () => (
  <div
    data-hero-desk-site=""
    className={`${SITE_TOKENS} absolute inset-0 flex flex-col overflow-hidden bg-[var(--site-canvas)] text-[var(--site-text)]`}
  >
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--site-line)] px-inset">
      <div className="flex items-center gap-tight">
        <span className="grid size-6 place-items-center rounded-md bg-[var(--site-accent)] text-chip text-[var(--site-accent-ink)]">
          H
        </span>
        <span className="text-heading">Harborline</span>
      </div>
      <nav className="flex items-center gap-default text-ui text-[var(--site-text-muted)]">
        {NAV.map((item) => (
          <span key={item}>{item}</span>
        ))}
        <span className="grid size-7 place-items-center rounded-full bg-[var(--site-raised)] text-chip text-[var(--site-text)]">
          RH
        </span>
      </nav>
    </header>
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_248px] gap-section p-inset">
      <section className="flex flex-col gap-default">
        <div className="flex flex-col gap-tight">
          <span className="text-title">Complete your order</span>
          <span className="text-ui text-[var(--site-text-muted)]">
            Your plan starts today. Cancel any time from the billing page.
          </span>
        </div>
        <div className="flex items-center gap-tight">
          {STEPS.map((step, index) => (
            <div key={step.label} className="flex items-center gap-tight">
              <span
                className={
                  step.isDone
                    ? 'grid size-5 place-items-center rounded-full bg-[var(--site-accent-wash)] text-chip text-[var(--site-accent)]'
                    : 'grid size-5 place-items-center rounded-full bg-[var(--site-accent)] text-chip text-[var(--site-accent-ink)]'
                }
              >
                {index + 1}
              </span>
              <span
                className={
                  step.isDone
                    ? 'text-meta text-[var(--site-text-muted)]'
                    : 'text-meta text-[var(--site-text)]'
                }
              >
                {step.label}
              </span>
              {index < STEPS.length - 1 ? (
                <span className="h-px w-6 bg-[var(--site-line-strong)]" />
              ) : null}
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-default rounded-xl border border-[var(--site-line)] bg-[var(--site-surface)] p-default">
          <div className="flex flex-col gap-tight">
            <span className="text-meta text-[var(--site-text-muted)]">Email</span>
            <span className="flex h-9 items-center rounded-lg border border-[var(--site-line-strong)] bg-[var(--site-canvas)] px-3 text-ui">
              robin@northwind.dev
            </span>
          </div>
          <div className="flex flex-col gap-tight">
            <span className="text-meta text-[var(--site-text-muted)]">Card</span>
            <span className="flex h-9 items-center justify-between rounded-lg border border-[var(--site-accent)] bg-[var(--site-canvas)] px-3 text-ui">
              <span>4242 4242 4242 4242</span>
              <span className="text-meta text-[var(--site-text-faint)]">08 / 28 · 123</span>
            </span>
          </div>
          <span className="flex h-10 items-center justify-center rounded-lg bg-[var(--site-accent)] text-ui text-strong text-[var(--site-accent-ink)]">
            Pay $648.00
          </span>
          <span className="text-meta text-[var(--site-text-faint)]">
            Charged once per order, even when the bank sends the same event twice.
          </span>
        </div>
      </section>
      <aside className="flex flex-col gap-default self-start rounded-xl border border-[var(--site-line)] bg-[var(--site-surface)] p-default">
        <span className="text-ui text-strong">Order summary</span>
        {ITEMS.map((item) => (
          <div key={item.name} className="flex items-start gap-tight">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--site-raised)] text-chip text-[var(--site-text-muted)]">
              {item.initials}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-ui">{item.name}</span>
              <span className="text-meta text-[var(--site-text-muted)]">{item.note}</span>
            </div>
            <span className="text-ui">{item.price}</span>
          </div>
        ))}
        <div className="flex flex-col gap-tight border-t border-[var(--site-line)] pt-tight">
          {TOTALS.map((line) => (
            <div
              key={line.label}
              className="flex justify-between text-ui text-[var(--site-text-muted)]"
            >
              <span>{line.label}</span>
              <span>{line.value}</span>
            </div>
          ))}
          <div className="flex justify-between text-ui text-strong">
            <span>Total</span>
            <span>$648.00</span>
          </div>
        </div>
      </aside>
    </div>
  </div>
);
