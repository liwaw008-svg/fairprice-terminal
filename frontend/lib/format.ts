// Rendering helpers. Figures come from the contract as decimal strings. We keep
// integer semantics with BigInt where practical and only convert for display.

export function toBig(value: string | number | undefined | null): bigint {
  if (value === undefined || value === null || value === '') return 0n;
  try {
    return BigInt(typeof value === 'number' ? Math.trunc(value) : value.split('.')[0]);
  } catch {
    return 0n;
  }
}

export function groupInt(value: string | number | bigint): string {
  const n = typeof value === 'bigint' ? value : toBig(String(value));
  const neg = n < 0n;
  const digits = (neg ? -n : n).toString();
  const parts: string[] = [];
  for (let i = digits.length; i > 0; i -= 3) {
    parts.unshift(digits.slice(Math.max(0, i - 3), i));
  }
  return (neg ? '-' : '') + parts.join(',');
}

// Delta of the fair midpoint versus the seller ask, in basis points.
export function deltaBps(mid: string | number, ask: string | number): number {
  const m = Number(toBig(String(mid)));
  const a = Number(toBig(String(ask)));
  if (a <= 0) return 0;
  return Math.round(((m - a) / a) * 10000);
}

export function formatBps(bps: number): string {
  const sign = bps > 0 ? '+' : bps < 0 ? '' : '';
  return `${sign}${(bps / 100).toFixed(2)}%`;
}

export function shortHash(value: string, head = 6, tail = 4): string {
  if (!value) return '';
  if (value.length <= head + tail + 2) return value;
  return `${value.slice(0, head)}\u2026${value.slice(-tail)}`;
}

export function shortTime(iso: string): string {
  if (!iso) return '--';
  const t = iso.replace('T', ' ').split('.')[0];
  return t.length > 19 ? t.slice(0, 19) : t;
}

const CATEGORY_GLYPH: Record<string, string> = {
  electronics: 'ELC',
  furniture: 'FRN',
  vehicle: 'VHC',
  apparel: 'APP',
  collectible: 'CLB',
  tool: 'TŌL',
  instrument: 'INS',
  appliance: 'APL',
  art: 'ART',
  other: 'OTH',
};

export function categoryTag(category: string): string {
  return CATEGORY_GLYPH[category] || category.slice(0, 3).toUpperCase();
}

export function stateTag(state: string): string {
  switch (state) {
    case 'appraised':
      return 'QUOTED';
    case 'rejected':
      return 'REJECT';
    case 'unpriced':
      return 'UNQTD';
    default:
      return state.toUpperCase();
  }
}
