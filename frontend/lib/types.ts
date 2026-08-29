// Shapes returned by the contract views, normalized for the UI. The contract
// returns numeric figures as decimal strings, we keep them as strings and parse
// with BigInt or Number only at render edges to avoid precision surprises.

export interface Listing {
  listingId: string;
  seller: string;
  title: string;
  category: string;
  condition: string;
  askUnitPrice: string;
  description: string;
  createdAt: string;
  appraiseState: 'unpriced' | 'appraised' | 'rejected' | string;
  bandLow: string;
  bandMid: string;
  bandHigh: string;
  confidence: string;
  rationale: string;
  revision: string;
  updatedAt: string;
}

export interface DeskSummary {
  contractOwner: string;
  totalListed: string;
  totalAppraised: string;
  totalRejected: string;
  categories: string[];
  conditions: string[];
  pageLimit: number;
  minUnitPrice: string;
  maxUnitPrice: string;
}

export interface PageResult {
  total: number;
  offset: number;
  limit: number;
  nextOffset: number;
  hasMore: boolean;
  items: Listing[];
}

export interface Comparable {
  title: string;
  condition: string;
  bandLow: number;
  bandMid: number;
  bandHigh: number;
}

export interface ComparablesResult {
  listingId: string;
  category: string;
  comparables: Comparable[];
}
