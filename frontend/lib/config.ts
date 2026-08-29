// Desk configuration. Values are read from the build environment so the same
// static export can point at different networks without code changes.

export const CONTRACT_ADDRESS =
  process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || '';

export const NETWORK_NAME =
  process.env.NEXT_PUBLIC_GENLAYER_NETWORK || 'studionet';

export const EXPLORER_BASE_URL =
process.env.NEXT_PUBLIC_EXPLORER_BASE_URL ||
'https://studio.genlayer.com';

export const RPC_ENDPOINT = process.env.NEXT_PUBLIC_GENLAYER_RPC_URL || '';

export const HAS_CONTRACT = CONTRACT_ADDRESS.length > 0;

// Canonical vocabulary. Kept in one place so the composer and the tape agree
// with the contract. These mirror the contract constants exactly.
export const CATEGORIES = [
  'electronics',
  'furniture',
  'vehicle',
  'apparel',
  'collectible',
  'tool',
  'instrument',
  'appliance',
  'art',
  'other',
] as const;

export const CONDITIONS = [
  'salvage',
  'poor',
  'fair',
  'good',
  'excellent',
  'mint',
] as const;

export type Category = (typeof CATEGORIES)[number];
export type Condition = (typeof CONDITIONS)[number];

export function explorerTxUrl(txHash: string): string {
  return EXPLORER_BASE_URL.replace(/\/$/, '');
}

export function explorerContractUrl(address: string): string {
  return EXPLORER_BASE_URL.replace(/\/$/, '');
}
