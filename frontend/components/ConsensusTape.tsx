'use client';

// ConsensusTape: the bottom transaction lifecycle strip. When a write is in
// flight it stages the transaction hash and the status lifecycle as a
// horizontal readout, and a traveling pulse runs the strip (animation:
// consensusPulse). Timeout statuses annotate the active segment rather than
// ending the poll.

import type { TxTrack } from '../lib/useTx';
import { LIFECYCLE_SEGMENTS, isTerminal, isTimeout, statusName, timeoutNote } from '../lib/tx';
import { explorerTxUrl } from '../lib/config';
import { shortHash } from '../lib/format';
import styles from './ConsensusTape.module.css';

interface Props {
  track: TxTrack;
  onDismiss: () => void;
}

function segmentState(segCode: number, current: number | null): string {
  if (current === null) return 'idle';
  // Non terminal timeouts hold at whatever the last real stage was.
  const effective = isTimeout(current) ? 2 : current;
  if (effective === segCode) return 'active';
  // ACCEPTED (5) implies all prior stages done; FINALIZED (7) implies all done.
  const order = LIFECYCLE_SEGMENTS.map((s) => s.code);
  const ci = order.indexOf(effective);
  const si = order.indexOf(segCode);
  if (ci >= 0 && si >= 0 && si < ci) return 'done';
  return 'idle';
}

export default function ConsensusTape({ track, onDismiss }: Props) {
  const active = track.phase !== 'idle';
  const code = track.statusCode;
  const inFlight = active && !isTerminal(code) && track.phase !== 'error';
  const seg = LIFECYCLE_SEGMENTS.find((s) => segmentState(s.code, code) === 'active');

  return (
    <div className={`${styles.tape} ${active ? styles.open : ''}`} aria-live="polite">
      <div className={styles.label}>
        <span className={styles.marker}>CONSENSUS</span>
        <span className={styles.action}>{track.label || 'DESK IDLE'}</span>
      </div>

      <div className={styles.body}>
        {!active && (
          <span className={styles.idle}>
            No order in flight. Submit a listing or an appraisal to open the tape.
          </span>
        )}

        {active && (
          <>
            {inFlight && <div className={styles.pulse} aria-hidden="true" />}
            <div className={styles.segments}>
              {LIFECYCLE_SEGMENTS.map((s) => {
                const st = segmentState(s.code, code);
                return (
                  <div key={s.code} className={`${styles.segment} ${styles[`seg_${st}`]}`}>
                    <span className={styles.segLabel}>{s.label}</span>
                    <span className={styles.segNote}>{s.note}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className={styles.status}>
        {track.hash && (
          <a
            className={styles.hash}
            href={explorerTxUrl(track.hash)}
            target="_blank"
            rel="noreferrer"
            title={track.hash}
          >
            {shortHash(track.hash, 8, 6)}
          </a>
        )}
        <span className={`${styles.code} ${styles[`ph_${track.phase}`]}`}>
          {track.phase === 'error' ? 'ERROR' : statusName(code)}
        </span>
        {isTimeout(code) && <span className={styles.note}>{timeoutNote(code)}</span>}
        {seg && !isTimeout(code) && track.phase !== 'error' && (
          <span className={styles.note}>{seg.note}</span>
        )}
        {track.error && <span className={styles.errNote}>{track.error}</span>}
        {active && (isTerminal(code) || track.phase === 'error') && (
          <button type="button" className={styles.dismiss} onClick={onDismiss}>
            CLEAR
          </button>
        )}
      </div>
    </div>
  );
}
