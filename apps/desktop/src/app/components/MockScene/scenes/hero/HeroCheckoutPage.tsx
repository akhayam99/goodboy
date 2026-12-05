import type { CSSProperties } from 'react';
import { ROW } from './heroCheckoutRow';
import { HeroCheckoutLine } from './HeroCheckoutLine';
import { HeroPickCursor } from './HeroPickCursor';

const TINT = 'oklch(0.5 0.19 259)';
const INK = 'rgb(29 34 48)';
const MUTED = 'rgb(91 97 112)';
const LINE = 'rgb(230 232 236)';
const BRAND = 'rgb(232 89 12)';

const PAGE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  height: '100%',
  background: 'rgb(246 247 249)',
  color: INK,
  font: '13px/18px system-ui, sans-serif',
};

const NAV: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  height: 44,
  padding: '0 20px',
  background: 'rgb(255 255 255)',
  borderBottom: `1px solid ${LINE}`,
  flexShrink: 0,
};

const GRID: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1.1fr 1fr',
  gap: 20,
  padding: 20,
};

const CARD: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  padding: 16,
  background: 'rgb(255 255 255)',
  border: `1px solid ${LINE}`,
  borderRadius: 10,
};

const CARD_WIDE: CSSProperties = { ...CARD, margin: '0 20px' };

const HEADING: CSSProperties = { font: '600 14px/20px system-ui, sans-serif' };

const RULE: CSSProperties = { height: 1, background: LINE };

const PAY: CSSProperties = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: 40,
  marginTop: 24,
  borderRadius: 8,
  background: BRAND,
  color: 'rgb(255 255 255)',
  font: '600 14px/20px system-ui, sans-serif',
};

const RING: CSSProperties = {
  position: 'absolute',
  inset: 0,
  borderRadius: 2,
  pointerEvents: 'none',
  boxShadow: `0 0 0 2px ${TINT}`,
  background: `color-mix(in oklch, ${TINT} 16%, transparent)`,
};

const TAG: CSSProperties = {
  position: 'absolute',
  right: 0,
  bottom: 'calc(100% + 6px)',
  padding: '2px 6px',
  borderRadius: 4,
  background: TINT,
  color: 'rgb(255 255 255)',
  font: '500 11px/16px ui-monospace, SFMono-Regular, Menlo, monospace',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
};

export const HeroCheckoutPage = () => (
  <div style={PAGE}>
    <div style={NAV}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
        <span style={{ width: 16, height: 16, borderRadius: 4, background: BRAND }} />
        Harborline
      </span>
      <span style={{ color: MUTED }}>Cart, 2 items</span>
    </div>
    <div style={GRID}>
      <div style={CARD}>
        <span style={HEADING}>Order summary</span>
        <HeroCheckoutLine
          name="Dockside annual plan"
          note="Northwind Freight, 1 seat"
          price="$72.00"
        />
        <HeroCheckoutLine name="Priority support" note="12 months" price="$9.00" />
        <div style={RULE} />
        <div style={{ ...ROW, color: MUTED }}>
          <span>Subtotal</span>
          <span>$81.00</span>
        </div>
        <div style={{ ...ROW, color: MUTED }}>
          <span>Tax</span>
          <span>$4.00</span>
        </div>
      </div>
      <div style={CARD}>
        <span style={HEADING}>Payment</span>
        <div style={{ ...ROW, color: MUTED }}>
          <span>Visa ending 4242</span>
          <span>12/28</span>
        </div>
        <div style={RULE} />
        <div style={{ ...ROW, font: '600 16px/24px system-ui, sans-serif' }}>
          <span>Total</span>
          <span>$85.00</span>
        </div>
        <div style={PAY}>
          Pay $85.00
          <span style={RING} />
          <span style={TAG}>
            {'<PayButton> '}
            <span style={{ opacity: 0.8 }}>button.pay · 261×40</span>
          </span>
          <HeroPickCursor />
        </div>
      </div>
    </div>
    <div style={CARD_WIDE}>
      <span style={HEADING}>Billing details</span>
      <div style={{ ...ROW, color: MUTED }}>
        <span>Northwind Freight, Dockside Quay</span>
        <span>Receipt by email</span>
      </div>
    </div>
  </div>
);
