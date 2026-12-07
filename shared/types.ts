export type ItemCategory =
  | 'Electronics'
  | 'Keys & IDs'
  | 'Bags & Cases'
  | 'Books & Notes'
  | 'Personal Gear'
  | 'Accessories';

export type ItemStatus = 'available' | 'claimed';

export type SearchLanguage = 'auto' | 'en' | 'hi' | 'hinglish';

export type SortOrder = 'relevance' | 'newest';

export type ClaimVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface FoundItem {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  location: string;
  dateFound: string;
  turnInSpot: string;
  finderName: string;
  contactInfo: string;
  status: ItemStatus;
  imageUrl: string | null;
  createdAt: string;
  pendingClaimsCount?: number;
}

export interface CreateFoundItemInput {
  name: string;
  category: ItemCategory;
  description: string;
  location: string;
  dateFound: string;
  turnInSpot: string;
  finderName: string;
  contactInfo: string;
}

export interface LostItemMatchRequest {
  name: string;
  description: string;
  location?: string;
  language?: SearchLanguage;
  category?: ItemCategory | 'all';
  sortBy?: SortOrder;
}

export interface VisualMatchRequest {
  imageBase64: string;
  mimeType: string;
  extraNotes?: string;
  location?: string;
  language?: SearchLanguage;
}

export interface VisualCharacteristics {
  objectType: string;
  primaryColors: string[];
  brandOrModel: string;
  distinguishingFeatures: string[];
  visualSummary: string;
}

export interface SemanticMatchItem {
  itemId: string;
  similarityScore: number;
  explanation: string;
  matchedAttributes: string[];
  item: FoundItem;
}

export interface SemanticMatchResponse {
  matches: SemanticMatchItem[];
  totalChecked: number;
  summary: string;
  modelUsed: string;
  languageUsed?: SearchLanguage;
}

export interface VisualMatchResponse extends SemanticMatchResponse {
  isClearItemPhoto: boolean;
  imageQualityWarning?: string;
  detectedAnalysis: VisualCharacteristics | null;
}

export interface DuplicateCandidate {
  itemId: string;
  similarityScore: number;
  reason: string;
  item: FoundItem;
}

export interface DuplicateCheckResponse {
  hasPotentialDuplicates: boolean;
  duplicates: DuplicateCandidate[];
  summary: string;
}

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantDraftSearch {
  readyToSearch: boolean;
  name: string;
  description: string;
  location: string;
}

export interface AssistantResponse {
  reply: string;
  suggestedFollowUps: string[];
  draftSearch: AssistantDraftSearch | null;
}

export interface ClaimRecord {
  id: string;
  itemId: string;
  itemName: string;
  itemLocation: string;
  turnInSpot: string;
  claimantName: string;
  studentIdMasked: string;
  ownershipProof: string;
  verificationStatus: ClaimVerificationStatus;
  reviewerNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface CreateClaimInput {
  claimantName: string;
  studentId: string;
  claimantContact: string;
  ownershipProof: string;
}

export interface CategoryStat {
  category: ItemCategory;
  total: number;
  returned: number;
  available: number;
}

export interface LocationStat {
  location: string;
  count: number;
}

export interface MonthlyRecoveryStat {
  month: string;
  foundCount: number;
  returnedCount: number;
}

export interface CampusAnalyticsResponse {
  totalFoundItems: number;
  totalReturnedItems: number;
  availableItems: number;
  pendingClaims: number;
  approvedClaims: number;
  recoveryRatePercent: number;
  topCategories: CategoryStat[];
  frequentLocations: LocationStat[];
  monthlyStats: MonthlyRecoveryStat[];
}
