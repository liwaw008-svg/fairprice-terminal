'use client';

// ListingsTape: the dense selectable monospace listings table. Selecting or
// hovering a row runs the rowSweep phosphor highlight animation.

import { useMemo } from 'react';
import type { Listing } from '../lib/types';
import {
  categoryTag,
  deltaBps,
  formatBps,
  groupInt,
  stateTag,
  toBig,
} from '../lib/format';
import styles from './ListingsTape.module.css';

interface Props {
  listings: Listing[];
  selectedId: string | null;
  categoryFilter: string | null;
  onSelect: (id: string) => void;
}

export default function ListingsTape({
  listings,
  selectedId,
  categoryFilter,
  onSelect,
}: Props) {
  const rows = useMemo(() => {
    const filtered = categoryFilter
      ? listings.filter((l) => l.category === categoryFilter)
      : listings;
    return filtered;
  }, [listings, categoryFilter]);

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <span className={styles.cSym}>SYMBOL</span>
        <span className={styles.cCat}>CAT</span>
        <span className={styles.cCond}>COND</span>
        <span className={styles.cNum}>ASK</span>
        <span className={styles.cNum}>FAIR MID</span>
        <span className={styles.cNum}>DELTA</span>
        <span className={styles.cState}>STATE</span>
      </div>
      <div className={styles.body} role="listbox" aria-label="Listings tape">
        {rows.length === 0 && (
          <div className={styles.empty}>
            NO INSTRUMENTS ON THIS FILTER. LIST A GOOD TO OPEN THE BOOK.
          </div>
        )}
        {rows.map((l) => {
          const priced = l.appraiseState === 'appraised';
          const bps = priced ? deltaBps(l.bandMid, l.askUnitPrice) : 0;
          const dir = !priced ? 'flat' : bps > 0 ? 'up' : bps < 0 ? 'dn' : 'flat';
          const active = l.listingId === selectedId;
          return (
            <button
              key={l.listingId}
              type="button"
              role="option"
              aria-selected={active}
              className={`${styles.row} ${active ? styles.active : ''} ${
                styles[`s_${l.appraiseState}`] || ''
              }`}
              onClick={() => onSelect(l.listingId)}
            >
              <span className={styles.cSym} title={l.title}>
                {l.listingId}
                <em className={styles.title}>{l.title}</em>
              </span>
              <span className={styles.cCat}>{categoryTag(l.category)}</span>
              <span className={styles.cCond}>{l.condition.slice(0, 4).toUpperCase()}</span>
              <span className={`${styles.cNum} mono-fig`}>{groupInt(l.askUnitPrice)}</span>
              <span className={`${styles.cNum} mono-fig`}>
                {priced ? groupInt(l.bandMid) : '----'}
              </span>
              <span className={`${styles.cNum} mono-fig ${styles[dir]}`}>
                {priced ? formatBps(bps) : '--'}
              </span>
              <span className={`${styles.cState} ${styles[`tag_${l.appraiseState}`] || ''}`}>
                {stateTag(l.appraiseState)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
