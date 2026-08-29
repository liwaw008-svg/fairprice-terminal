'use client';

// InspectorPanel: the right rail detail and action console for the selected
// good. Shows full attributes, description, appraisal rationale, comparables,
// and the two desk actions: list a new good and request an appraisal. Writes
// route through the parent so the consensus tape can stage the lifecycle.

import { useState } from 'react';
import type { ComparablesResult, Listing } from '../lib/types';
import { CATEGORIES, CONDITIONS } from '../lib/config';
import { groupInt, shortHash, shortTime } from '../lib/format';
import type { ListGoodInput } from '../lib/genlayer';
import styles from './InspectorPanel.module.css';

interface Props {
  listing: Listing | null;
  comparables: ComparablesResult | null;
  walletAddress: string | null;
  busy: boolean;
  onConnect: () => void;
  onListGood: (input: ListGoodInput) => void;
  onRequestAppraisal: (listingId: string) => void;
}

type Tab = 'inspect' | 'list';

export default function InspectorPanel({
  listing,
  comparables,
  walletAddress,
  busy,
  onConnect,
  onListGood,
  onRequestAppraisal,
}: Props) {
  const [tab, setTab] = useState<Tab>('inspect');

  const isSeller =
    !!listing &&
    !!walletAddress &&
    listing.seller.toLowerCase() === walletAddress.toLowerCase();

  return (
    <aside className={styles.panel} aria-label="Inspector">
      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'inspect'}
          className={`${styles.tab} ${tab === 'inspect' ? styles.tabOn : ''}`}
          onClick={() => setTab('inspect')}
        >
          Inspector
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'list'}
          className={`${styles.tab} ${tab === 'list' ? styles.tabOn : ''}`}
          onClick={() => setTab('list')}
        >
          List Good
        </button>
      </div>

      {tab === 'inspect' && (
        <div className={styles.scroll}>
          {!listing && (
            <div className={styles.blank}>
              NO INSTRUMENT SELECTED. PICK A ROW FROM THE TAPE, OR OPEN THE LIST
              GOOD TAB TO ADD ONE.
            </div>
          )}

          {listing && (
            <>
              <div className={styles.idRow}>
                <span className={styles.idSym}>{listing.listingId}</span>
                <span className={`${styles.stateTag} ${styles[`st_${listing.appraiseState}`] || ''}`}>
                  {listing.appraiseState.toUpperCase()}
                </span>
              </div>
              <h2 className={styles.title}>{listing.title}</h2>

              <dl className={styles.attrs}>
                <Attr k="Category" v={listing.category} />
                <Attr k="Condition" v={listing.condition} />
                <Attr k="Seller Ask" v={groupInt(listing.askUnitPrice)} mono />
                <Attr k="Seller" v={shortHash(listing.seller)} mono />
                <Attr k="Listed" v={shortTime(listing.createdAt)} mono />
                <Attr k="Updated" v={shortTime(listing.updatedAt)} mono />
              </dl>

              <div className={styles.block}>
                <span className="label">Description</span>
                <p className={styles.desc}>{listing.description}</p>
              </div>

              <div className={styles.block}>
                <span className="label">Appraisal Rationale</span>
                <p className={styles.rationale}>
                  {listing.rationale
                    ? listing.rationale
                    : 'No appraisal on record. Request one to print a fair band.'}
                </p>
              </div>

              <div className={styles.block}>
                <span className="label">
                  Comparables{comparables ? ` (${comparables.comparables.length})` : ''}
                </span>
                {comparables && comparables.comparables.length > 0 ? (
                  <table className={styles.compTable}>
                    <thead>
                      <tr>
                        <th>TITLE</th>
                        <th>COND</th>
                        <th className={styles.num}>MID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparables.comparables.map((c, i) => (
                        <tr key={i}>
                          <td className={styles.compTitle}>{c.title}</td>
                          <td>{c.condition.slice(0, 4).toUpperCase()}</td>
                          <td className={`${styles.num} mono-fig`}>{groupInt(c.bandMid)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className={styles.muted}>
                    No appraised peers in this category yet.
                  </p>
                )}
              </div>

              <div className={styles.actions}>
                {!walletAddress ? (
                  <button type="button" className={styles.primary} onClick={onConnect}>
                    Connect Wallet To Operate
                  </button>
                ) : isSeller ? (
                  <button
                    type="button"
                    className={styles.primary}
                    disabled={busy}
                    onClick={() => onRequestAppraisal(listing.listingId)}
                  >
                    {busy ? 'Order In Flight' : 'Request Appraisal'}
                  </button>
                ) : (
                  <p className={styles.muted}>
                    Only the seller of record may request an appraisal for this
                    instrument.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'list' && (
        <ListGoodForm
          walletAddress={walletAddress}
          busy={busy}
          onConnect={onConnect}
          onSubmit={(input) => {
            onListGood(input);
          }}
        />
      )}
    </aside>
  );
}

function Attr({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className={styles.attr}>
      <dt className="label">{k}</dt>
      <dd className={mono ? 'mono-fig' : undefined}>{v}</dd>
    </div>
  );
}

function ListGoodForm({
  walletAddress,
  busy,
  onConnect,
  onSubmit,
}: {
  walletAddress: string | null;
  busy: boolean;
  onConnect: () => void;
  onSubmit: (input: ListGoodInput) => void;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [condition, setCondition] = useState<string>('good');
  const [ask, setAsk] = useState('');
  const [description, setDescription] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const t = title.trim();
    const d = description.trim();
    const askNum = Number(ask);
    if (t.length < 2) {
      setErr('Title must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(askNum) || askNum < 1) {
      setErr('Ask must be a whole number of at least 1.');
      return;
    }
    if (d.length < 8) {
      setErr('Description must be at least 8 characters.');
      return;
    }
    onSubmit({
      title: t,
      category,
      condition,
      askUnitPrice: Math.trunc(askNum),
      description: d,
    });
  };

  return (
    <form className={styles.scroll} onSubmit={submit}>
      <p className={styles.formIntro}>
        List a good as an instrument. The desk stores it unpriced until an
        appraisal prints a consensus fair band.
      </p>

      <label className={styles.field}>
        <span className="label">Title</span>
        <input
          className={styles.input}
          value={title}
          maxLength={80}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Vintage synthesizer, 61 keys"
        />
      </label>

      <div className={styles.fieldRow}>
        <label className={styles.field}>
          <span className="label">Category</span>
          <select
            className={styles.input}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span className="label">Condition</span>
          <select
            className={styles.input}
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
          >
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className={styles.field}>
        <span className="label">Seller Ask (whole units)</span>
        <input
          className={styles.input}
          value={ask}
          inputMode="numeric"
          onChange={(e) => setAsk(e.target.value.replace(/[^0-9]/g, ''))}
          placeholder="1200"
        />
      </label>

      <label className={styles.field}>
        <span className="label">Description</span>
        <textarea
          className={styles.textarea}
          value={description}
          maxLength={1200}
          rows={5}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Condition notes, provenance, defects, accessories. Facts, not sales copy."
        />
      </label>

      {err && <p className={styles.err}>{err}</p>}

      <div className={styles.actions}>
        {!walletAddress ? (
          <button type="button" className={styles.primary} onClick={onConnect}>
            Connect Wallet To List
          </button>
        ) : (
          <button type="submit" className={styles.primary} disabled={busy}>
            {busy ? 'Order In Flight' : 'List Good'}
          </button>
        )}
      </div>
    </form>
  );
}
