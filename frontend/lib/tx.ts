// Transaction status vocabulary, shared by the consensus tape and the polling
// loop. These numeric codes are the GenLayer transaction statuses.

export const TX_STATUS: Record<number, string> = {
  1: 'PENDING',
  2: 'PROPOSING',
  3: 'COMMITTING',
  4: 'REVEALING',
  5: 'ACCEPTED',
  6: 'UNDETERMINED',
  7: 'FINALIZED',
  8: 'CANCELED',
  12: 'VALIDATORS_TIMEOUT',
  13: 'LEADER_TIMEOUT',
};

export const TERMINAL_TX_STATUSES = new Set([5, 6, 7, 8]);
export const NON_TERMINAL_TIMEOUTS = new Set([12, 13]);

// The lifecycle segments the consensus tape draws, in order. Timeout statuses
// are not shown as segments, they annotate the currently active segment.
export const LIFECYCLE_SEGMENTS: Array<{ code: number; label: string; note: string }> = [
  { code: 1, label: 'PENDING', note: 'Order queued at the desk gate' },
  { code: 2, label: 'PROPOSING', note: 'Leader appraiser drafts a band' },
  { code: 3, label: 'COMMITTING', note: 'Validators seal independent quotes' },
  { code: 4, label: 'REVEALING', note: 'Sealed quotes revealed and compared' },
  { code: 5, label: 'ACCEPTED', note: 'Band agreed, quote prints canonical' },
  { code: 7, label: 'FINALIZED', note: 'Quote settled in the ledger' },
];

export function timeoutNote(code: number | null): string {
  if (code === 13) return 'Leader timed out. Not terminal, the desk keeps polling.';
  if (code === 12) return 'Validators timed out. Not terminal, the desk keeps polling.';
  return '';
}

export function statusName(code: number | null): string {
  if (code === null || code === undefined) return 'IDLE';
  return TX_STATUS[code] || 'UNKNOWN';
}

export function isTerminal(code: number | null): boolean {
  return code !== null && TERMINAL_TX_STATUSES.has(code);
}

export function isTimeout(code: number | null): boolean {
  return code !== null && NON_TERMINAL_TIMEOUTS.has(code);
}
