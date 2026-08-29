// Thin wrapper around genlayer-js. Every chain touch flows through here so the
// UI never imports the SDK directly. Clients are built lazily in the browser so
// the static export never evaluates wallet or network code during prerender.
// Reads work without a wallet, writes require a connected account.

import { CONTRACT_ADDRESS, NETWORK_NAME, RPC_ENDPOINT } from './config';
import type {
  ComparablesResult,
  DeskSummary,
  Listing,
  PageResult,
} from './types';

// The genlayer-js client surface is loosely typed; a permissive alias keeps the
// wrapper thin without pulling the full SDK types into the static export.
type AnyClient = any;

let readClient: AnyClient | null = null;
let writeClient: AnyClient | null = null;

export interface WalletOption {
  id: string;
  label: string;
}

const discoveredProviders = new Map<string, AnyClient>();

function injectedWalletProviders(): AnyClient[] {
  const injected = (globalThis as AnyClient).ethereum;
  const providers = Array.isArray(injected?.providers) ? injected.providers : [injected];
  return providers.filter((provider: AnyClient, index: number) =>
    Boolean(provider?.request) && providers.indexOf(provider) === index,
  );
}

function walletOption(provider: AnyClient, index: number): WalletOption {
  if (provider?.isRabby) return { id: `rabby-${index}`, label: 'Rabby Wallet' };
  if (provider?.isMetaMask) return { id: `metamask-${index}`, label: 'MetaMask' };
  if (provider?.isCoinbaseWallet) return { id: `coinbase-${index}`, label: 'Coinbase Wallet' };
  return { id: `browser-${index}`, label: 'Browser Wallet' };
}

function rememberProvider(id: string, provider: AnyClient): void {
  if (provider?.request) discoveredProviders.set(id, provider);
}

export function availableWallets(): WalletOption[] {
  return injectedWalletProviders().map((provider, index) => {
    const option = walletOption(provider, index);
    rememberProvider(option.id, provider);
    return option;
  });
}

export async function discoverWallets(): Promise<WalletOption[]> {
  const direct = availableWallets();
  if (typeof window === 'undefined') return direct;
  const announced = new Map<string, WalletOption>();
  const onAnnounce = (event: Event) => {
    const detail = (event as CustomEvent).detail as { info?: { rdns?: string; name?: string }; provider?: AnyClient };
    if (!detail?.provider?.request) return;
    const rdns = detail.info?.rdns ?? detail.info?.name ?? `wallet-${announced.size}`;
    const id = `eip6963-${rdns}`;
    rememberProvider(id, detail.provider);
    announced.set(id, { id, label: detail.info?.name || walletOption(detail.provider, announced.size).label });
  };
  window.addEventListener('eip6963:announceProvider', onAnnounce as EventListener);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  await new Promise((resolve) => window.setTimeout(resolve, 160));
  window.removeEventListener('eip6963:announceProvider', onAnnounce as EventListener);
  const result = [...direct, ...announced.values()];
  return result.filter((option, index) => result.findIndex((item) => item.label === option.label) === index);
}

function injectedWalletProvider(walletId?: string): AnyClient | null {
  if (walletId && discoveredProviders.has(walletId)) return discoveredProviders.get(walletId) ?? null;
  const providers = injectedWalletProviders();
  if (walletId) {
    const selected = providers.find((provider: AnyClient, index: number) => walletOption(provider, index).id === walletId);
    if (selected) return selected;
  }
  return providers[0] ?? null;
}

async function loadSdk() {
  const sdk: AnyClient = await import('genlayer-js');
  const chains: AnyClient = await import('genlayer-js/chains');
  return { sdk, chains };
}

function resolveChain(chains: AnyClient): AnyClient {
  const name = NETWORK_NAME.toLowerCase();
  if (name.includes('bradbury') && chains.testnetBradbury) return chains.testnetBradbury;
  if (name.includes('asimov') && chains.testnetAsimov) return chains.testnetAsimov;
  if (name.includes('local') && chains.localnet) return chains.localnet;
  if (name.includes('studio') && chains.studionet) return chains.studionet;
  return (
    chains.studionet ??
    chains.localnet ??
    chains.testnetAsimov ??
    chains.testnetBradbury ??
    Object.values(chains).find((v) => v && typeof v === 'object')
  );
}

async function ensureWalletChain(eth: AnyClient, chain: AnyClient): Promise<void> {
  const chainId = `0x${Number(chain.id).toString(16)}`;
  if ((await eth.request({ method: 'eth_chainId' })).toLowerCase() === chainId) return;
  // /api/genlayer is valid for the application proxy but MetaMask requires a
  // complete HTTPS URL when adding or switching a network.
  const configuredUrls = chain.rpcUrls?.default?.http ?? [];
  const rpcUrls = configuredUrls.filter((url: string) => /^https:\/\//i.test(url));
  if (rpcUrls.length === 0 && NETWORK_NAME.toLowerCase().includes('studio')) {
    rpcUrls.push('https://studio.genlayer.com/api');
  }
  const params = {
    chainId,
    chainName: chain.name,
    rpcUrls,
    nativeCurrency: chain.nativeCurrency,
    blockExplorerUrls: ['https://explorer-studio.genlayer.com'],
  };
  try {
    await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
  } catch (error: AnyClient) {
    if (error?.code !== 4902) throw error;
    await eth.request({ method: 'wallet_addEthereumChain', params: [params] });
    await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
  }
}

export async function getReadClient(): Promise<AnyClient> {
  if (readClient) return readClient;
  const { sdk, chains } = await loadSdk();
  readClient = sdk.createClient({ chain: resolveChain(chains), ...(RPC_ENDPOINT ? { endpoint: RPC_ENDPOINT } : {}) });
  return readClient;
}

export interface WalletState {
  address: string;
}

export async function connectWallet(walletId?: string): Promise<WalletState> {
  const eth = injectedWalletProvider(walletId);
  if (!eth || !eth.request) {
    throw new Error('No browser wallet was detected. Install MetaMask, Rabby, Coinbase Wallet, or another EVM wallet.');
  }
  const { sdk, chains } = await loadSdk();
  const chain = resolveChain(chains);
  await ensureWalletChain(eth, chain);
  const accounts: string[] = await eth.request({ method: 'eth_requestAccounts' });
  if (!accounts || accounts.length === 0) {
    throw new Error('Wallet returned no accounts.');
  }
  const createAccount = sdk.createAccountFromWallet as
    | ((provider: unknown) => unknown)
    | undefined;
  const account = createAccount ? createAccount(eth) : (accounts[0] as AnyClient);
  writeClient = sdk.createClient({
    chain,
    account,
    provider: eth,
    ...(RPC_ENDPOINT ? { endpoint: RPC_ENDPOINT } : {}),
  });
  return { address: accounts[0] };
}

export function currentWriteClient(): AnyClient | null {
  return writeClient;
}

function unwrap(raw: unknown): unknown {
  if (raw && typeof raw === 'object' && 'result' in (raw as Record<string, unknown>)) {
    return (raw as Record<string, unknown>).result;
  }
  return raw;
}

async function readMethod<T>(method: string, args: unknown[] = []): Promise<T> {
  const client = await getReadClient();
  const raw = await client.readContract({
    address: CONTRACT_ADDRESS as AnyClient,
    functionName: method,
    args,
  });
  return unwrap(raw) as T;
}

export function fetchSummary(): Promise<DeskSummary> {
  return readMethod<DeskSummary>('get_summary');
}

export function fetchCategoryCounts(): Promise<Record<string, number>> {
  return readMethod<Record<string, number>>('get_category_counts');
}

export function fetchPage(offset: number, limit: number): Promise<PageResult> {
  return readMethod<PageResult>('get_page', [offset, limit]);
}

export function fetchListing(listingId: string): Promise<Listing> {
  return readMethod<Listing>('get_listing', [listingId]);
}

export function fetchComparables(listingId: string): Promise<ComparablesResult> {
  return readMethod<ComparablesResult>('get_comparables', [listingId]);
}

export interface ListGoodInput {
  title: string;
  category: string;
  condition: string;
  askUnitPrice: number;
  description: string;
}

export async function submitListGood(input: ListGoodInput): Promise<string> {
  if (!writeClient) {
    throw new Error('Wallet not connected.');
  }
  const hash: string = await writeClient.writeContract({
    address: CONTRACT_ADDRESS as AnyClient,
    functionName: 'list_good',
    args: [
      input.title,
      input.category,
      input.condition,
      input.askUnitPrice,
      input.description,
    ],
    value: 0n,
  });
  return hash;
}

export async function submitRequestAppraisal(listingId: string): Promise<string> {
  if (!writeClient) {
    throw new Error('Wallet not connected.');
  }
  const hash: string = await writeClient.writeContract({
    address: CONTRACT_ADDRESS as AnyClient,
    functionName: 'request_appraisal',
    args: [listingId],
    value: 0n,
  });
  return hash;
}

// Poll a transaction by hash. Uses the read client, which does not execute the
// GenVM, matching the preferred status polling path. Returns the numeric code
// and keeps working through the non terminal timeout statuses.
export async function getTxStatusCode(hash: string): Promise<number | null> {
  const client = await getReadClient();
  try {
    const receipt: AnyClient = await client.getTransaction({ hash });
    if (!receipt) return null;
    const raw =
      receipt.statusCode ??
      receipt.status ??
      receipt.tx_status ??
      receipt.data?.status;
    if (typeof raw === 'number') return raw;
    if (typeof raw === 'string') {
      const asNum = Number(raw);
      if (!Number.isNaN(asNum)) return asNum;
      const byName: Record<string, number> = {
        PENDING: 1,
        PROPOSING: 2,
        COMMITTING: 3,
        REVEALING: 4,
        ACCEPTED: 5,
        UNDETERMINED: 6,
        FINALIZED: 7,
        CANCELED: 8,
        VALIDATORS_TIMEOUT: 12,
        LEADER_TIMEOUT: 13,
      };
      return byName[raw] ?? null;
    }
    return null;
  } catch {
    return null;
  }
}
