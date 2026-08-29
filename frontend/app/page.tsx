'use client';

// FairPrice Terminal: the valuation desk. The first paint is the product
// surface, a market console. Top ticker, left listings tape, center gauges,
// right inspector, bottom consensus tape. No marketing hero.

import { useCallback, useMemo, useState } from 'react';
import PriceTicker from '../components/PriceTicker';
import ListingsTape from '../components/ListingsTape';
import ValuationGauge from '../components/ValuationGauge';
import InspectorPanel from '../components/InspectorPanel';
import ConsensusTape from '../components/ConsensusTape';
import { useDesk } from '../lib/useDesk';
import { useTx } from '../lib/useTx';
import {
  connectWallet,
  submitListGood,
  submitRequestAppraisal,
  type WalletOption,
  type ListGoodInput,
} from '../lib/genlayer';
import {
  CATEGORIES,
  CONTRACT_ADDRESS,
  EXPLORER_BASE_URL,
  HAS_CONTRACT,
  NETWORK_NAME,
  explorerContractUrl,
} from '../lib/config';
import { categoryTag, shortHash } from '../lib/format';
import styles from './page.module.css';

function walletErrorMessage(err: unknown): string {
  if (err && typeof err === 'object') {
    const issue = err as { code?: number; message?: string };
    if (issue.code === 4001) return 'Wallet request was cancelled. Approve the request to connect.';
    if (issue.message) return issue.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return 'Wallet connection failed. Make sure your browser wallet is unlocked.';
}

export default function Page() {
  const [wallet, setWallet] = useState<string | null>(null);
  const [walletErr, setWalletErr] = useState<string | null>(null);
  const [walletPicker, setWalletPicker] = useState(false);
  const [walletOptions, setWalletOptions] = useState<WalletOption[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  const { track, run, dismiss, busy } = useTx(() => {
    void refresh();
  });

  const { state, refresh, select } = useDesk(busy);

  const onConnect = useCallback(async () => {
    setWalletErr(null);
    const options = await (await import('../lib/genlayer')).discoverWallets();
    if (options.length === 0) {
      setWalletErr('No browser wallet was detected. Install MetaMask, Rabby, Coinbase Wallet, or another EVM wallet.');
      return;
    }
    setWalletOptions(options);
    setWalletPicker(true);
  }, []);

  const onWalletSelect = useCallback(async (walletId: string) => {
    setWalletErr(null);
    try {
      const res = await connectWallet(walletId);
      setWallet(res.address);
      setWalletPicker(false);
    } catch (err) {
      setWalletErr(walletErrorMessage(err));
    }
  }, []);

  const onListGood = useCallback(
    (input: ListGoodInput) => {
      void run(`LIST ${input.title.slice(0, 24)}`, () => submitListGood(input));
    },
    [run],
  );

  const onRequestAppraisal = useCallback(
    (listingId: string) => {
      void run(`APPRAISE ${listingId}`, () => submitRequestAppraisal(listingId));
    },
    [run],
  );

  const counts = state.counts;
  const totalListed = state.summary ? state.summary.totalListed : '0';
  const totalAppraised = state.summary ? state.summary.totalAppraised : '0';
  const totalRejected = state.summary ? state.summary.totalRejected : '0';

  const filterChips = useMemo(() => {
    return CATEGORIES.map((c) => ({
      key: c,
      tag: categoryTag(c),
      count: counts[c] ?? 0,
    }));
  }, [counts]);

  return (
    <main className={styles.desk}>
      <PriceTicker listings={state.listings} />

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>GENLAYER / PUBLIC MARKET INTELLIGENCE</p>
          <h1>The price is a claim.<br /><em>Consensus is the proof.</em></h1>
          <p className={styles.heroText}>FairPrice turns scattered market evidence into an auditable valuation. Independent validators compare live references, reject weak signals, and publish one explainable range on-chain.</p>
          <div className={styles.heroActions}>
            <button type="button" onClick={onConnect}>{wallet ? `DESK ${shortHash(wallet, 6, 4)}` : 'OPEN A VALUATION DESK'}</button>
            <a href={explorerContractUrl(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer">VERIFY THE CONTRACT ↗</a>
          </div>
        </div>
        <div className={styles.marketCard}>
          <div className={styles.marketTop}><span>REFERENCE BASKET / LIVE</span><b>FP–01</b></div>
          <div className={styles.range}><small>CONSENSUS RANGE</small><strong>$1,840 — $2,120</strong><span>87% EVIDENCE CONFIDENCE</span></div>
          <div className={styles.signals}><span><i className={styles.good}/>3 VERIFIED SOURCES</span><span><i className={styles.warn}/>1 OUTLIER REJECTED</span></div>
          <div className={styles.spark}><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div>
        </div>
      </section>

      <section className={styles.method}>
        <article><span>01</span><div><b>LIST THE GOOD</b><p>Describe the item and anchor its condition in a public record.</p></div></article>
        <article><span>02</span><div><b>GATHER COMPARABLES</b><p>Validators inspect independent market sources—not a seller&apos;s preferred quote.</p></div></article>
        <article><span>03</span><div><b>SETTLE THE RANGE</b><p>The contract publishes the median, confidence, and rejected evidence.</p></div></article>
      </section>

      <header className={styles.commandBar}>
        <div className={styles.identity}>
          <span className={styles.brand}>FAIRPRICE TERMINAL</span>
          <span className={styles.tagline}>AI VALUATION DESK</span>
        </div>

        <div className={styles.counters}>
          <Counter label="Listed" value={totalListed} />
          <Counter label="Quoted" value={totalAppraised} tone="up" />
          <Counter label="Rejected" value={totalRejected} tone="dn" />
          <Counter
            label="Sync"
            value={state.lastSync ? new Date(state.lastSync).toLocaleTimeString() : '--'}
          />
        </div>

        <div className={styles.chain}>
          <span className={styles.net}>
            <span className="label">Network</span>
            <span className={styles.netVal}>{NETWORK_NAME}</span>
          </span>
          <span className={styles.contract}>
            <span className="label">Contract</span>
            {HAS_CONTRACT ? (
              <a
                href={explorerContractUrl(CONTRACT_ADDRESS)}
                target="_blank"
                rel="noreferrer"
                className={styles.addr}
                title={CONTRACT_ADDRESS}
              >
                {shortHash(CONTRACT_ADDRESS, 8, 6)}
              </a>
            ) : (
              <span className={styles.addrOff}>NOT CONFIGURED</span>
            )}
          </span>
          {wallet ? (
            <span className={styles.wallet} title={wallet}>
              <span className="label">Desk</span>
              <span className={styles.addr}>{shortHash(wallet, 6, 4)}</span>
            </span>
          ) : (
            <button type="button" className={styles.connect} onClick={onConnect}>
              Connect Wallet
            </button>
          )}
        </div>
      </header>

      {walletErr && <div className={styles.banner}>{walletErr}</div>}
      {walletPicker && (
        <div className={styles.walletOverlay} role="dialog" aria-modal="true" aria-label="Choose wallet">
          <div className={styles.walletDialog}>
            <div>
              <p className={styles.walletEyebrow}>WALLET LINK</p>
              <h2>Choose your wallet</h2>
              <p>Only the wallet you choose will receive the Studionet request.</p>
            </div>
            <div className={styles.walletChoices}>
              {walletOptions.map((option) => (
                <button key={option.id} type="button" onClick={() => void onWalletSelect(option.id)}>
                  {option.label}
                </button>
              ))}
            </div>
            <button type="button" className={styles.walletCancel} onClick={() => setWalletPicker(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {!HAS_CONTRACT && (
        <div className={styles.banner}>
          Contract address not set. Define NEXT_PUBLIC_CONTRACT_ADDRESS,
          NEXT_PUBLIC_GENLAYER_NETWORK, and NEXT_PUBLIC_EXPLORER_BASE_URL to bring
          the desk online. Explorer base: {EXPLORER_BASE_URL}
        </div>
      )}
      {state.error && HAS_CONTRACT && (
        <div className={styles.banner}>Read error: {state.error}</div>
      )}

      <div className={styles.deskTitle}><div><span>LIVE VALUATION FLOOR</span><h2>Evidence desk</h2></div><p>{state.listings.length ? `${state.listings.length} active instruments` : 'No instruments yet — connect a wallet to open the first public valuation.'}</p></div>
      <div className={styles.grid}>
        <section className={styles.left} aria-label="Listings tape">
          <div className={styles.filterStrip}>
            <button
              type="button"
              className={`${styles.filterChip} ${categoryFilter === null ? styles.filterOn : ''}`}
              onClick={() => setCategoryFilter(null)}
            >
              ALL <em>{state.listings.length}</em>
            </button>
            {filterChips.map((c) => (
              <button
                key={c.key}
                type="button"
                className={`${styles.filterChip} ${
                  categoryFilter === c.key ? styles.filterOn : ''
                }`}
                onClick={() => setCategoryFilter(c.key === categoryFilter ? null : c.key)}
              >
                {c.tag} <em>{c.count}</em>
              </button>
            ))}
          </div>
          <ListingsTape
            listings={state.listings}
            selectedId={state.selectedId}
            categoryFilter={categoryFilter}
            onSelect={(id) => void select(id)}
          />
        </section>

        <section className={styles.center}>
          <ValuationGauge listing={state.selected} />
        </section>

        <section className={styles.right}>
          <InspectorPanel
            listing={state.selected}
            comparables={state.comparables}
            walletAddress={wallet}
            busy={busy}
            onConnect={onConnect}
            onListGood={onListGood}
            onRequestAppraisal={onRequestAppraisal}
          />
        </section>
      </div>

      <ConsensusTape track={track} onDismiss={dismiss} />
    </main>
  );
}

function Counter({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'up' | 'dn';
}) {
  return (
    <div className={styles.counter}>
      <span className="label">{label}</span>
      <span className={`mono-fig ${tone === 'up' ? 'up' : tone === 'dn' ? 'dn' : ''}`}>
        {value}
      </span>
    </div>
  );
}
