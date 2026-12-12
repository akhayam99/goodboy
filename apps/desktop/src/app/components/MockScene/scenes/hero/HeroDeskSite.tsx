const NAV = ['Shop', 'Plans', 'Docs', 'Support'];

const STEPS = ['Cart', 'Details', 'Payment'];

const FIELDS = [
  { label: 'Email', value: 'robin@northwind.dev' },
  { label: 'Card number', value: '4242 4242 4242 4242' },
];

const SHORT_FIELDS = [
  { label: 'Expiry', value: '08 / 28' },
  { label: 'CVC', value: '123' },
];

const ITEMS = [
  { name: 'Team plan', note: '5 seats, billed yearly', price: '$540.00' },
  { name: 'Priority support', note: 'Add-on', price: '$60.00' },
];

const TOTALS = [
  { label: 'Subtotal', value: '$600.00' },
  { label: 'Tax', value: '$48.00' },
];

export const HeroDeskSite = () => (
  <div
    data-hero-desk-site=""
    className="absolute inset-0 flex flex-col overflow-hidden bg-[#0b1322] text-[#e7eef9]"
  >
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#1c2a44] px-inset">
      <div className="flex items-center gap-tight">
        <span className="size-5 rounded-md bg-[#2dd4bf]" />
        <span className="text-heading">Harborline</span>
      </div>
      <nav className="flex items-center gap-default text-ui text-[#8ea2c0]">
        {NAV.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </nav>
    </header>
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_240px] gap-section p-inset">
      <section className="flex flex-col gap-default">
        <div className="flex flex-col gap-tight">
          <span className="text-title">Checkout</span>
          <div className="flex items-center gap-tight text-meta text-[#8ea2c0]">
            {STEPS.map((step, index) => (
              <span
                key={step}
                className={index === STEPS.length - 1 ? 'text-[#e7eef9]' : undefined}
              >
                {index + 1}. {step}
              </span>
            ))}
          </div>
        </div>
        {FIELDS.map((field) => (
          <div key={field.label} className="flex flex-col gap-tight">
            <span className="text-ui text-[#8ea2c0]">{field.label}</span>
            <span className="flex h-9 items-center rounded-md border border-[#243556] bg-[#0f1a2e] px-3 text-ui">
              {field.value}
            </span>
          </div>
        ))}
        <div className="grid grid-cols-2 gap-default">
          {SHORT_FIELDS.map((field) => (
            <div key={field.label} className="flex flex-col gap-tight">
              <span className="text-ui text-[#8ea2c0]">{field.label}</span>
              <span className="flex h-9 items-center rounded-md border border-[#243556] bg-[#0f1a2e] px-3 text-ui">
                {field.value}
              </span>
            </div>
          ))}
        </div>
        <span className="flex h-10 items-center justify-center rounded-md bg-[#2dd4bf] text-ui text-strong text-[#04201c]">
          Pay $648.00
        </span>
        <span className="text-meta text-[#62779a]">
          Payments are processed once per order, even when a webhook is sent twice.
        </span>
      </section>
      <aside className="flex flex-col gap-default self-start rounded-lg border border-[#1c2a44] bg-[#101b31] p-default">
        <span className="text-heading">Order summary</span>
        {ITEMS.map((item) => (
          <div key={item.name} className="flex items-start justify-between gap-tight">
            <div className="flex flex-col">
              <span className="text-ui">{item.name}</span>
              <span className="text-meta text-[#8ea2c0]">{item.note}</span>
            </div>
            <span className="text-ui">{item.price}</span>
          </div>
        ))}
        <div className="flex flex-col gap-tight border-t border-[#1c2a44] pt-tight">
          {TOTALS.map((line) => (
            <div key={line.label} className="flex justify-between text-ui text-[#8ea2c0]">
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
