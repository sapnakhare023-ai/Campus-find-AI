import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AssistantMessage,
  AssistantResponse,
  CreateFoundItemInput,
  DuplicateCandidate,
  DuplicateCheckResponse,
  FoundItem,
  LostItemMatchRequest,
  SearchLanguage,
  SemanticMatchItem,
  SemanticMatchResponse,
  VisualMatchRequest,
  VisualMatchResponse,
} from '../shared/types.ts';

export const GEMINI_FLASH_MODEL = 'gemini-4-hydrogen';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

export class GeminiServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 500, code = 'GEMINI_ERROR') {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

interface RawGeminiMatch {
  itemId: string;
  similarityScore: number;
  explanation: string;
  matchedAttributes?: string[];
}

interface RawGeminiMatchResponse {
  summary: string;
  matches: RawGeminiMatch[];
}

interface RawVisualMatchResponse {
  isClearItemPhoto: boolean;
  imageQualityWarning?: string;
  detectedAnalysis: {
    objectType: string;
    primaryColors: string[];
    brandOrModel: string;
    distinguishingFeatures: string[];
    visualSummary: string;
  };
  summary: string;
  matches: RawGeminiMatch[];
}

interface RawDuplicateResponse {
  summary: string;
  duplicates: Array<{
    itemId: string;
    similarityScore: number;
    reason: string;
  }>;
}

interface RawAssistantResponse {
  reply: string;
  suggestedFollowUps: string[];
  draftSearch: {
    readyToSearch: boolean;
    name: string;
    description: string;
    location: string;
  };
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Settings > Secrets.',
      503,
      'API_KEY_MISSING',
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getLanguageDirective(language: SearchLanguage = 'auto'): string {
  switch (language) {
    case 'hi':
      return 'Respond in natural, clear Hindi written in Devanagari script (हिंदी) for all user-facing strings (summary, explanation, matchedAttributes, visualSummary, reply). Keep item IDs like CF-1001 unchanged.';
    case 'hinglish':
      return 'Respond in natural, friendly Hinglish (conversational Hindi-English written in Latin/Roman script, e.g., "Yeh matte black headphones Student Union espresso bar ke paas mile hain") for all user-facing strings (summary, explanation, matchedAttributes, visualSummary, reply). Keep item IDs like CF-1001 unchanged.';
    case 'auto':
      return 'Detect the language of the student query automatically: if written in Devanagari Hindi, respond in clear Hindi (Devanagari); if written in Hinglish (Hindi-English mix in Roman script like "Mera black bag library ke paas kho gaya"), respond in natural Hinglish; otherwise respond in clear English. Keep item IDs like CF-1001 unchanged.';
    case 'en':
    default:
      return 'Respond in clear, natural English for all user-facing strings.';
  }
}

function getErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null) {
    const maybeErr = err as { status?: number; code?: number };
    if (typeof maybeErr.status === 'number') return maybeErr.status;
    if (typeof maybeErr.code === 'number') return maybeErr.code;
  }
  return undefined;
}

function isRetryableError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  ) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('temporarily unavailable') ||
    msg.includes('timeout')
  );
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWithGeminiRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (err instanceof GeminiServiceError) {
        throw err;
      }
      if (attempt < maxAttempts && isRetryableError(err)) {
        await sleep(500 * attempt);
        continue;
      }
      break;
    }
  }

  const status = getErrorStatus(lastError);
  const rawMessage =
    lastError instanceof Error ? lastError.message : 'Unknown Gemini API error';
  const normalized = rawMessage.toLowerCase();

  if (
    status === 400 ||
    status === 403 ||
    normalized.includes('api_key_invalid') ||
    normalized.includes('permission_denied')
  ) {
    throw new GeminiServiceError(
      'Gemini API authentication failed. Verify GEMINI_API_KEY in Settings > Secrets.',
      502,
      'API_KEY_INVALID',
    );
  }

  if (status === 429 || normalized.includes('resource_exhausted')) {
    throw new GeminiServiceError(
      'Gemini API rate limit reached. Please wait a moment and try again.',
      429,
      'RATE_LIMITED',
    );
  }

  if (status === 404 || normalized.includes('not_found')) {
    throw new GeminiServiceError(
      `Configured Gemini model (${GEMINI_FLASH_MODEL}) is unavailable for this key or project.`,
      502,
      'MODEL_UNAVAILABLE',
    );
  }

  throw new GeminiServiceError(
    `AI service error: ${rawMessage}`,
    502,
    'UPSTREAM_GEMINI_ERROR',
  );
}

function hydrateValidatedMatches(
  rawMatches: RawGeminiMatch[] | undefined,
  foundItems: FoundItem[],
  minScore = 25,
  sortBy: 'relevance' | 'newest' = 'relevance',
): SemanticMatchItem[] {
  const itemById = new Map<string, FoundItem>(
    foundItems.map((item) => [item.id, item]),
  );
  const seenIds = new Set<string>();
  const validMatches: SemanticMatchItem[] = [];

  if (Array.isArray(rawMatches)) {
    for (const candidate of rawMatches) {
      if (!candidate || typeof candidate.itemId !== 'string') continue;
      const item = itemById.get(candidate.itemId);
      if (!item || seenIds.has(item.id)) continue;

      const score = Math.max(
        0,
        Math.min(100, Math.round(Number(candidate.similarityScore) || 0)),
      );
      if (score < minScore) continue;

      seenIds.add(item.id);
      validMatches.push({
        itemId: item.id,
        similarityScore: score,
        explanation:
          typeof candidate.explanation === 'string' &&
          candidate.explanation.trim().length > 0
            ? candidate.explanation.trim()
            : 'Matches key attributes from your lost item search.',
        matchedAttributes: Array.isArray(candidate.matchedAttributes)
          ? candidate.matchedAttributes
              .filter(
                (attr): attr is string =>
                  typeof attr === 'string' && attr.trim().length > 0,
              )
              .slice(0, 4)
          : [],
        item,
      });
    }
  }

  if (sortBy === 'newest') {
    validMatches.sort((a, b) => {
      const dateCompare = b.item.dateFound.localeCompare(a.item.dateFound);
      if (dateCompare !== 0) return dateCompare;
      return b.item.createdAt.localeCompare(a.item.createdAt);
    });
  } else {
    validMatches.sort((a, b) => b.similarityScore - a.similarityScore);
  }

  return validMatches;
}

export async function matchLostItemWithGemini(
  query: LostItemMatchRequest,
  foundItems: FoundItem[],
): Promise<SemanticMatchResponse> {
  const language: SearchLanguage = query.language ?? 'auto';
  const sortBy = query.sortBy ?? 'relevance';

  if (foundItems.length === 0) {
    const emptyMsg =
      language === 'hi'
        ? 'तुलना करने के लिए डेटाबेस में अभी कोई अनक्लेम्ड (unclaimed) वस्तु उपलब्ध नहीं है।'
        : language === 'hinglish'
          ? 'Abhi database mein compare karne ke liye koi unclaimed item available nahi hai.'
          : 'There are currently no unclaimed found items matching your filter criteria.';
    return {
      matches: [],
      totalChecked: 0,
      summary: emptyMsg,
      modelUsed: GEMINI_FLASH_MODEL,
      languageUsed: language,
    };
  }

  const ai = createGeminiClient();

  const inventoryCatalog = foundItems.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    description: item.description,
    locationFound: item.location,
    dateFound: item.dateFound,
  }));

  const promptPayload = {
    preferredOutputLanguage: language,
    lostItem: {
      name: query.name,
      description: query.description,
      lastSeenLocation: query.location?.trim() || 'Not specified',
    },
    foundInventory: inventoryCatalog,
  };

  const systemInstruction = `You are the multilingual semantic matching engine for CampusFind AI, a university lost-and-found system.
Understand queries written in English, Hindi (Devanagari), or Hinglish (Hindi-English in Latin script) by full semantic meaning, not literal word-for-word translation.
Recognize common Hindi/Hinglish phrases and campus equivalents:
- "Mera black bag library ke paas kho gaya" / "kaala thaila / pouch / laptop bag" -> Bags & Cases such as "Charcoal 14-Inch Laptop Sleeve & USB-C Charger" found at "Main Library"
- "paani ki botal" / "नीली बोतल" / "neeli bottle" -> "Cobalt Blue 32oz Insulated Water Bottle"
- "chabi ka guccha" / "नीला lanyard aur tag" -> "Navy University Lanyard with Keys & Tracking Tag"
- "kaale wireless headphones" / "ANC kan ke headphones" -> "Matte Black Over-Ear Wireless Headphones in Case"
- "kitaab aur calculator" / "organic chemistry book" -> "Organic Chemistry Hardcover & TI-84 Graphing Calculator"
- Location phrases like "ke paas" (near), "mein" (in), "par" (at), "kho gaya / chhoot gaya / gir gaya" (lost/left/dropped).

Compare the lostItem against every item in foundInventory:
- Assign an integer similarityScore from 0 to 100.
- Include plausible matches with similarityScore >= 25, sorted highest to lowest.
- Every itemId MUST exactly match an id from foundInventory. Never invent IDs.
- Keep each explanation to 1-2 concrete sentences citing specific matching or contrasting traits.
- ${getLanguageDirective(language)}`;

  return runWithGeminiRetry(async () => {
    const response = await ai.models.generateContent({
      model: GEMINI_FLASH_MODEL,
      contents: JSON.stringify(promptPayload),
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description:
                'A concise 1-sentence overview of the semantic comparison outcome in the requested language.',
            },
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  itemId: { type: Type.STRING },
                  similarityScore: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  matchedAttributes: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['itemId', 'similarityScore', 'explanation'],
              },
            },
          },
          required: ['summary', 'matches'],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      throw new GeminiServiceError(
        'Gemini returned an empty response while analyzing found items.',
        502,
        'EMPTY_MODEL_RESPONSE',
      );
    }

    let parsed: RawGeminiMatchResponse;
    try {
      parsed = JSON.parse(rawText) as RawGeminiMatchResponse;
    } catch {
      throw new GeminiServiceError(
        'Unable to parse structured match results from Gemini.',
        502,
        'INVALID_MODEL_JSON',
      );
    }

    const validMatches = hydrateValidatedMatches(
      parsed.matches,
      foundItems,
      25,
      sortBy,
    );

    return {
      matches: validMatches,
      totalChecked: foundItems.length,
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
          ? parsed.summary.trim()
          : `Checked ${foundItems.length} unclaimed campus items.`,
      modelUsed: GEMINI_FLASH_MODEL,
      languageUsed: language,
    };
  });
}

export async function matchLostImageWithGemini(
  request: VisualMatchRequest,
  foundItems: FoundItem[],
): Promise<VisualMatchResponse> {
  const language: SearchLanguage = request.language ?? 'en';
  const cleanMime = request.mimeType.trim().toLowerCase();

  if (!ALLOWED_IMAGE_MIME_TYPES.has(cleanMime)) {
    throw new GeminiServiceError(
      'Unsupported image format. Please upload a JPEG, PNG, or WebP photo.',
      400,
      'UNSUPPORTED_IMAGE_TYPE',
    );
  }

  const strippedBase64 = request.imageBase64
    .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
    .replace(/\s+/g, '');

  if (!strippedBase64 || !/^[A-Za-z0-9+/=]+$/.test(strippedBase64)) {
    throw new GeminiServiceError(
      'Invalid image payload. Please upload a valid image file.',
      400,
      'INVALID_IMAGE_DATA',
    );
  }

  const byteLength = Buffer.from(strippedBase64, 'base64').byteLength;
  if (byteLength === 0) {
    throw new GeminiServiceError(
      'Uploaded image is empty.',
      400,
      'EMPTY_IMAGE',
    );
  }
  if (byteLength > MAX_IMAGE_BYTES) {
    throw new GeminiServiceError(
      'Image exceeds the 4 MB upload limit. Please compress or choose a smaller photo.',
      400,
      'IMAGE_TOO_LARGE',
    );
  }

  const ai = createGeminiClient();

  const inventoryCatalog = foundItems.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    description: item.description,
    locationFound: item.location,
    dateFound: item.dateFound,
  }));

  const textContext = JSON.stringify({
    preferredOutputLanguage: language,
    extraStudentNotes: request.extraNotes?.trim() || 'None provided',
    lastSeenLocation: request.location?.trim() || 'Not specified',
    foundInventory: inventoryCatalog,
  });

  const systemInstruction = `You are the multimodal visual search engine for CampusFind AI.
Analyze the uploaded student photo carefully:
1. Determine if the image shows a clear, identifiable personal belonging or object (electronics, bottle, keys, bag, book, accessory, etc.). If the image is too blurry, pitch dark, blank, an unrelated meme/screenshot, or does not clearly depict an item, set isClearItemPhoto to false, explain what is wrong in imageQualityWarning, and return matches as [].
2. Extract visible characteristics accurately: objectType, primaryColors, brandOrModel (or "Unbranded / Not visible"), distinguishingFeatures (stickers, straps, carabiners, zippers, scuffs, text), and a concise visualSummary.
3. Compare those extracted visual traits + any extraStudentNotes/lastSeenLocation against foundInventory.
4. Return matches with similarityScore >= 25 sorted highest to lowest. Every itemId MUST come from foundInventory.
5. ${getLanguageDirective(language)}`;

  return runWithGeminiRetry(async () => {
    const response = await ai.models.generateContent({
      model: GEMINI_FLASH_MODEL,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: cleanMime,
              data: strippedBase64,
            },
          },
          { text: textContext },
        ],
      },
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isClearItemPhoto: { type: Type.BOOLEAN },
            imageQualityWarning: { type: Type.STRING },
            detectedAnalysis: {
              type: Type.OBJECT,
              properties: {
                objectType: { type: Type.STRING },
                primaryColors: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                brandOrModel: { type: Type.STRING },
                distinguishingFeatures: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                visualSummary: { type: Type.STRING },
              },
              required: [
                'objectType',
                'primaryColors',
                'brandOrModel',
                'distinguishingFeatures',
                'visualSummary',
              ],
            },
            summary: { type: Type.STRING },
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  itemId: { type: Type.STRING },
                  similarityScore: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  matchedAttributes: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['itemId', 'similarityScore', 'explanation'],
              },
            },
          },
          required: [
            'isClearItemPhoto',
            'detectedAnalysis',
            'summary',
            'matches',
          ],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      throw new GeminiServiceError(
        'Gemini returned an empty response while analyzing the photo.',
        502,
        'EMPTY_MODEL_RESPONSE',
      );
    }

    let parsed: RawVisualMatchResponse;
    try {
      parsed = JSON.parse(rawText) as RawVisualMatchResponse;
    } catch {
      throw new GeminiServiceError(
        'Unable to parse structured visual search results from Gemini.',
        502,
        'INVALID_MODEL_JSON',
      );
    }

    const isClear = Boolean(parsed.isClearItemPhoto);
    const validMatches = isClear
      ? hydrateValidatedMatches(parsed.matches, foundItems, 25, 'relevance')
      : [];

    return {
      isClearItemPhoto: isClear,
      imageQualityWarning: !isClear
        ? parsed.imageQualityWarning?.trim() ||
          'The uploaded photo was too unclear to identify a specific belonging. Try a brighter, closer photo.'
        : undefined,
      detectedAnalysis: parsed.detectedAnalysis ?? null,
      matches: validMatches,
      totalChecked: foundItems.length,
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
          ? parsed.summary.trim()
          : 'Visual analysis completed.',
      modelUsed: GEMINI_FLASH_MODEL,
      languageUsed: language,
    };
  });
}

export async function detectDuplicateFoundItems(
  candidate: Pick<
    CreateFoundItemInput,
    'name' | 'category' | 'description' | 'location' | 'dateFound'
  >,
  existingItems: FoundItem[],
): Promise<DuplicateCheckResponse> {
  if (existingItems.length === 0) {
    return {
      hasPotentialDuplicates: false,
      duplicates: [],
      summary: 'No existing records to check for duplicates.',
    };
  }

  const ai = createGeminiClient();

  const payload = {
    newReport: candidate,
    existingRecords: existingItems.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      description: item.description,
      location: item.location,
      dateFound: item.dateFound,
      status: item.status,
    })),
  };

  const systemInstruction = `You are the duplicate-detection checker for CampusFind AI.
Compare newReport against existingRecords using semantic similarity (brand, item type, color, distinguishing marks, and campus location/date).
Identify any existing records that are likely the exact same physical item already logged (similarityScore >= 55).
Be conservative against false alarms (for example, a red umbrella and a black umbrella are not duplicates).
Return an empty duplicates array if the newReport appears to be a distinct item.
Every itemId MUST exist in existingRecords.`;

  return runWithGeminiRetry(async () => {
    const response = await ai.models.generateContent({
      model: GEMINI_FLASH_MODEL,
      contents: JSON.stringify(payload),
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            duplicates: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  itemId: { type: Type.STRING },
                  similarityScore: { type: Type.INTEGER },
                  reason: { type: Type.STRING },
                },
                required: ['itemId', 'similarityScore', 'reason'],
              },
            },
          },
          required: ['summary', 'duplicates'],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return {
        hasPotentialDuplicates: false,
        duplicates: [],
        summary: 'Duplicate check completed.',
      };
    }

    let parsed: RawDuplicateResponse;
    try {
      parsed = JSON.parse(rawText) as RawDuplicateResponse;
    } catch {
      return {
        hasPotentialDuplicates: false,
        duplicates: [],
        summary: 'Duplicate check completed.',
      };
    }

    const itemById = new Map<string, FoundItem>(
      existingItems.map((item) => [item.id, item]),
    );
    const seen = new Set<string>();
    const duplicates: DuplicateCandidate[] = [];

    if (Array.isArray(parsed.duplicates)) {
      for (const dup of parsed.duplicates) {
        if (!dup || typeof dup.itemId !== 'string') continue;
        const item = itemById.get(dup.itemId);
        if (!item || seen.has(item.id)) continue;
        const score = Math.max(
          0,
          Math.min(100, Math.round(Number(dup.similarityScore) || 0)),
        );
        if (score < 55) continue;
        seen.add(item.id);
        duplicates.push({
          itemId: item.id,
          similarityScore: score,
          reason:
            dup.reason?.trim() ||
            'Shares similar item description and campus location details.',
          item,
        });
      }
    }

    duplicates.sort((a, b) => b.similarityScore - a.similarityScore);

    return {
      hasPotentialDuplicates: duplicates.length > 0,
      duplicates,
      summary:
        parsed.summary?.trim() ||
        (duplicates.length > 0
          ? `Found ${duplicates.length} similar existing record(s).`
          : 'No duplicate reports detected.'),
    };
  });
}

export async function runCampusAssistantTurn(
  userMessage: string,
  history: AssistantMessage[],
  language: SearchLanguage = 'en',
): Promise<AssistantResponse> {
  const ai = createGeminiClient();

  const recentHistory = history.slice(-10).map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content.slice(0, 600) }],
  }));

  const systemInstruction = `You are the CampusFind AI Lost & Found Assistant for university students.
Your ONLY purpose is helping students recover lost campus belongings or report found ones:
1. Stay strictly focused on campus lost-and-found tasks. If a user asks unrelated questions (coding homework, general trivia, etc.), politely steer them back to describing their lost item or reporting a found belonging.
2. Ask concise, helpful clarifying questions to narrow down:
   - Object type & brand/model
   - Color, material, stickers, or protective case
   - Unique markings or contents inside
   - Last-seen campus building, room, or time
3. Guide them toward using the AI Lost-Item Search form (text or visual photo upload).
4. Whenever the conversation contains enough detail (at least an item type plus 1-2 clues or location), populate draftSearch with readyToSearch: true and concise values for name, description, and location so they can auto-fill the search form in one click. Otherwise set readyToSearch: false.
5. Provide 2-3 short clickable suggestedFollowUps that help the student answer your questions faster.
6. ${getLanguageDirective(language)}`;

  return runWithGeminiRetry(async () => {
    const response = await ai.models.generateContent({
      model: GEMINI_FLASH_MODEL,
      contents: [
        ...recentHistory,
        { role: 'user', parts: [{ text: userMessage }] },
      ],
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description:
                'Helpful, concise assistant response guiding the student.',
            },
            suggestedFollowUps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 short follow-up replies the student can click.',
            },
            draftSearch: {
              type: Type.OBJECT,
              properties: {
                readyToSearch: { type: Type.BOOLEAN },
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                location: { type: Type.STRING },
              },
              required: ['readyToSearch', 'name', 'description', 'location'],
            },
          },
          required: ['reply', 'suggestedFollowUps', 'draftSearch'],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      throw new GeminiServiceError(
        'Assistant returned an empty response.',
        502,
        'EMPTY_MODEL_RESPONSE',
      );
    }

    let parsed: RawAssistantResponse;
    try {
      parsed = JSON.parse(rawText) as RawAssistantResponse;
    } catch {
      throw new GeminiServiceError(
        'Unable to parse assistant response.',
        502,
        'INVALID_MODEL_JSON',
      );
    }

    return {
      reply:
        parsed.reply?.trim() ||
        'Could you share the color, brand, and where on campus you last had it?',
      suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps)
        ? parsed.suggestedFollowUps
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .slice(0, 3)
        : [],
      draftSearch: parsed.draftSearch
        ? {
            readyToSearch: Boolean(parsed.draftSearch.readyToSearch),
            name: parsed.draftSearch.name?.trim() || '',
            description: parsed.draftSearch.description?.trim() || '',
            location: parsed.draftSearch.location?.trim() || '',
          }
        : null,
    };
  });
}
