'use client';

// ValuationGauge: the center instrument stack for the selected good. A radial
// band gauge draws the fair low, mid, and high as an arc with a settling needle
// at the midpoint (animation: needleSettle), an ask marker so the operator can
// read the seller ask against the band, and a confidence meter. Changed figures
// flash via deltaFlash.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Listing } from '../lib/types';
import { formatBps, deltaBps, groupInt, toBig } from '../lib/format';
import styles from './ValuationGauge.module.css';

interface Props {
  listing: Listing | null;
}

// Arc geometry. The gauge sweeps 240 degrees from lower left to lower right.
const ARC_START = 150; // degrees
const ARC_SWEEP = 240; // degrees
const R = 92;
const CX = 120;
const CY = 128;

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function arcPath(r: number, startDeg: number, endDeg: number): string {
  const start = polar(CX, CY, r, startDeg);
  const end = polar(CX, CY, r, endDeg);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

// Map a value within [lo,hi] scale window to an angle on the arc.
function valueToAngle(value: number, lo: number, hi: number): number {
  if (hi <= lo) return ARC_START + ARC_SWEEP / 2;
  const t = Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
  return ARC_START + t * ARC_SWEEP;
}

export default function ValuationGauge({ listing }: Props) {
  const priced = listing?.appraiseState === 'appraised';

  const model = useMemo(() => {
    if (!listing) return null;
    const low = Number(toBig(listing.bandLow));
    const mid = Number(toBig(listing.bandMid));
    const high = Number(toBig(listing.bandHigh));
    const ask = Number(toBig(listing.askUnitPrice));
    const conf = Number(toBig(listing.confidence));
    // Scale window widens beyond the band so the ask marker stays on the dial
    // even when the ask sits outside the fair range.
    const span = Math.max(high - low, 1);
    const lo = Math.min(low, ask) - span * 0.25;
    const hi = Math.max(high, ask) + span * 0.25;
    return { low, mid, high, ask, conf, lo, hi };
  }, [listing]);

  // needleSettle: animate the needle angle from its previous resting place to
  // the fresh midpoint whenever a new band lands.
  const targetAngle = useMemo(() => {
    if (!model || !priced) return ARC_START + ARC_SWEEP / 2;
    return valueToAngle(model.mid, model.lo, model.hi);
  }, [model, priced]);

  const [angle, setAngle] = useState(targetAngle);
  const rafRef = useRef<number>(0);
  const fromRef = useRef(targetAngle);

  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setAngle(targetAngle);
      return;
    }
    const from = fromRef.current;
    const to = targetAngle;
    const dur = 900;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      // easeOutBack style settle for a mechanical overshoot.
      const eased = 1 - Math.pow(1 - p, 3);
      const cur = from + (to - from) * eased;
      setAngle(cur);
      if (p < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        fromRef.current = to;
      }
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [targetAngle]);

  const bandLowAngle = model && priced ? valueToAngle(model.low, model.lo, model.hi) : ARC_START;
  const bandHighAngle =
    model && priced ? valueToAngle(model.high, model.lo, model.hi) : ARC_START;
  const askAngle = model ? valueToAngle(model.ask, model.lo, model.hi) : ARC_START;

  const needle = polar(CX, CY, R - 8, angle);
  const askTick = polar(CX, CY, R + 6, askAngle);
  const askTickInner = polar(CX, CY, R - 14, askAngle);

  const bps = listing && priced ? deltaBps(listing.bandMid, listing.askUnitPrice) : 0;
  const dir = bps > 0 ? 'up' : bps < 0 ? 'dn' : 'flat';

  return (
    <section className={styles.stack} aria-label="Valuation gauges">
      <header className={styles.head}>
        <span className="label">Valuation Instrument</span>
        <span className={styles.sel}>{listing ? listing.listingId : 'NO SELECTION'}</span>
      </header>

      {!listing && (
        <div className={styles.blank}>
          SELECT AN INSTRUMENT ON THE TAPE TO LOAD ITS GAUGE.
        </div>
      )}

      {listing && (
        <>
          <div className={styles.dialWrap}>
            <svg viewBox="0 0 240 176" className={styles.dial} role="img"
              aria-label={priced ? 'Fair price band gauge' : 'Unpriced instrument'}>
              {/* Base track. */}
              <path
                d={arcPath(R, ARC_START, ARC_START + ARC_SWEEP)}
                className={styles.track}
              />
              {/* Fair band arc segment. */}
              {priced && (
                <path
                  d={arcPath(R, bandLowAngle, bandHighAngle)}
                  className={styles.band}
                />
              )}
              {/* Minor ticks. */}
              {Array.from({ length: 13 }).map((_, i) => {
                const a = ARC_START + (ARC_SWEEP * i) / 12;
                const o = polar(CX, CY, R + 2, a);
                const inr = polar(CX, CY, R - 6, a);
                return (
                  <line
                    key={i}
                    x1={inr.x}
                    y1={inr.y}
                    x2={o.x}
                    y2={o.y}
                    className={styles.tick}
                  />
                );
              })}
              {/* Ask marker. */}
              {model && (
                <line
                  x1={askTickInner.x}
                  y1={askTickInner.y}
                  x2={askTick.x}
                  y2={askTick.y}
                  className={styles.askTick}
                />
              )}
              {/* Needle. */}
              <line
                x1={CX}
                y1={CY}
                x2={needle.x}
                y2={needle.y}
                className={priced ? styles.needle : styles.needleIdle}
              />
              <circle cx={CX} cy={CY} r={5} className={styles.hub} />
              {/* Center readout. */}
              <text x={CX} y={CY - 34} textAnchor="middle" className={styles.midLabel}>
                {priced ? 'FAIR MID' : 'UNQUOTED'}
              </text>
              <text x={CX} y={CY - 14} textAnchor="middle" className={styles.midValue}>
                {priced ? groupInt(listing.bandMid) : '----'}
              </text>
            </svg>
          </div>

          <div className={styles.bandRow}>
            <FlashCell label="LOW" value={priced ? groupInt(listing.bandLow) : '----'} rev={listing.revision} />
            <FlashCell label="MID" value={priced ? groupInt(listing.bandMid) : '----'} rev={listing.revision} strong />
            <FlashCell label="HIGH" value={priced ? groupInt(listing.bandHigh) : '----'} rev={listing.revision} />
          </div>

          <div className={styles.metaRow}>
            <div className={styles.metaCell}>
              <span className="label">Seller Ask</span>
              <span className="mono-fig">{groupInt(listing.askUnitPrice)}</span>
            </div>
            <div className={styles.metaCell}>
              <span className="label">Ask vs Fair</span>
              <span className={`mono-fig ${styles[dir]}`}>
                {priced ? formatBps(bps) : '--'}
              </span>
            </div>
            <div className={styles.metaCell}>
              <span className="label">Revision</span>
              <span className="mono-fig">{listing.revision}</span>
            </div>
          </div>

          <div className={styles.confWrap}>
            <div className={styles.confHead}>
              <span className="label">Confidence</span>
              <span className="mono-fig">{priced ? `${model?.conf ?? 0}%` : '--'}</span>
            </div>
            <div className={styles.confTrack}>
              <div
                className={styles.confFill}
                style={{ width: `${priced ? Math.min(100, model?.conf ?? 0) : 0}%` }}
              />
            </div>
          </div>
        </>
      )}
    </section>
  );
}

// FlashCell: on a value or revision change, briefly flashes via deltaFlash.
function FlashCell({
  label,
  value,
  rev,
  strong,
}: {
  label: string;
  value: string;
  rev: string;
  strong?: boolean;
}) {
  const [flash, setFlash] = useState(false);
  const prev = useRef<string>(value + rev);
  useEffect(() => {
    const key = value + rev;
    if (prev.current !== key) {
      prev.current = key;
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 620);
      return () => clearTimeout(t);
    }
  }, [value, rev]);
  return (
    <div className={`${styles.bandCell} ${flash ? styles.flash : ''} ${strong ? styles.bandStrong : ''}`}>
      <span className="label">{label}</span>
      <span className="mono-fig">{value}</span>
    </div>
  );
}
