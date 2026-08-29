'use client';

// useTx: manages a single in-flight write transaction and its status polling.
// It polls by transaction hash on a slow cadence, keeps polling through the non
// terminal timeout statuses, and reports a phase the consensus tape can stage.
// AI write transactions may take minutes, so there is no artificial deadline.

import { useCallback, useEffect, useRef, useState } from 'react';
import { getTxStatusCode } from './genlayer';
import { isTerminal } from './tx';

// Poll transaction status on a measured cadence. Reads are rate limited, and
// gen_getTransactionByHash does not execute the GenVM, so this stays light.
const TX_POLL_MS = 6_000;

export type TxPhase = 'idle' | 'submitting' | 'pending' | 'done' | 'error';

export interface TxTrack {
  phase: TxPhase;
  label: string;
  hash: string | null;
  statusCode: number | null;
  error: string | null;
}

const IDLE: TxTrack = {
  phase: 'idle',
  label: '',
  hash: null,
  statusCode: null,
  error: null,
};

export function useTx(onAccepted: () => void) {
  const [track, setTrack] = useState<TxTrack>(IDLE);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const acceptedRef = useRef(onAccepted);
  acceptedRef.current = onAccepted;

  const stopPolling = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const beginPolling = useCallback(
    (hash: string) => {
      stopPolling();
      const poll = async () => {
        const code = await getTxStatusCode(hash);
        setTrack((t) => ({ ...t, statusCode: code, phase: 'pending' }));
        if (code !== null && isTerminal(code)) {
          stopPolling();
          // 5 ACCEPTED, 7 FINALIZED are the success codes; 6, 8 are failures.
          if (code === 5 || code === 7) {
            setTrack((t) => ({ ...t, phase: 'done' }));
            acceptedRef.current();
          } else {
            setTrack((t) => ({
              ...t,
              phase: 'error',
              error:
                code === 8
                  ? 'Transaction canceled.'
                  : 'Consensus undetermined. Try again.',
            }));
          }
        }
      };
      void poll();
      timerRef.current = setInterval(() => void poll(), TX_POLL_MS);
    },
    [stopPolling],
  );

  // Run a write. The submit function returns a transaction hash.
  const run = useCallback(
    async (label: string, submit: () => Promise<string>) => {
      setTrack({ phase: 'submitting', label, hash: null, statusCode: null, error: null });
      try {
        const hash = await submit();
        setTrack((t) => ({ ...t, hash, phase: 'pending', statusCode: 1 }));
        beginPolling(hash);
      } catch (err) {
        stopPolling();
        setTrack({
          phase: 'error',
          label,
          hash: null,
          statusCode: null,
          error: err instanceof Error ? err.message : 'Transaction failed to submit.',
        });
      }
    },
    [beginPolling, stopPolling],
  );

  const dismiss = useCallback(() => {
    stopPolling();
    setTrack(IDLE);
  }, [stopPolling]);

  useEffect(() => () => stopPolling(), [stopPolling]);

  // True while the desk should pause view polling to spare the rate limiter.
  const busy = track.phase === 'submitting' || track.phase === 'pending';

  return { track, run, dismiss, busy };
}
