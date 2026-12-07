import 'dotenv/config';
import express from 'express';
import type { Express, Request, Response } from 'express';
import {
  createFoundItem,
  createItemClaim,
  getFoundItemById,
  getRecoveryAnalytics,
  listFoundItems,
  listItemClaims,
  resolveItemClaim,
  updateFoundItemStatus,
} from './db.ts';
import {
  detectDuplicateFoundItems,
  GeminiServiceError,
  matchLostImageWithGemini,
  matchLostItemWithGemini,
  runCampusAssistantTurn,
} from './gemini.ts';
import type {
  AssistantMessage,
  ClaimVerificationStatus,
  ItemCategory,
  ItemStatus,
  SearchLanguage,
  SortOrder,
} from '../shared/types.ts';

const VALID_CATEGORIES = new Set<ItemCategory>([
  'Electronics',
  'Keys & IDs',
  'Bags & Cases',
  'Books & Notes',
  'Personal Gear',
  'Accessories',
]);

const VALID_STATUSES = new Set<ItemStatus>(['available', 'claimed']);
const VALID_LANGUAGES = new Set<SearchLanguage>(['auto', 'en', 'hi', 'hinglish']);
const VALID_SORT_ORDERS = new Set<SortOrder>(['relevance', 'newest']);
const VALID_CLAIM_STATUSES = new Set<ClaimVerificationStatus>([
  'pending',
  'approved',
  'rejected',
]);

function readTrimmedString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function parseLanguage(value: unknown): SearchLanguage {
  if (typeof value === 'string' && VALID_LANGUAGES.has(value as SearchLanguage)) {
    return value as SearchLanguage;
  }
  return 'auto';
}

function parseSortOrder(value: unknown): SortOrder {
  if (typeof value === 'string' && VALID_SORT_ORDERS.has(value as SortOrder)) {
    return value as SortOrder;
  }
  return 'relevance';
}

export function createApp(): Express {
  const app = express();

  const defaultJsonParser = express.json({ limit: '64kb' });
  const imageJsonParser = express.json({ limit: '7mb' });

  app.use((req, res, next) => {
    if (req.path === '/api/match-image') {
      imageJsonParser(req, res, next);
      return;
    }
    defaultJsonParser(req, res, next);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'campusfind-ai',
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY &&
          process.env.GEMINI_API_KEY.trim() !== '' &&
          process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY',
      ),
    });
  });

  app.get('/api/items', (req: Request, res: Response) => {
    try {
      const rawStatus =
        typeof req.query.status === 'string' ? req.query.status : 'all';
      const rawCategory =
        typeof req.query.category === 'string' ? req.query.category : 'all';
      const rawLocation =
        typeof req.query.location === 'string' ? req.query.location : 'all';
      const rawQuery = typeof req.query.q === 'string' ? req.query.q : '';

      const status =
        rawStatus === 'all' || VALID_STATUSES.has(rawStatus as ItemStatus)
          ? (rawStatus as ItemStatus | 'all')
          : 'all';

      const category =
        rawCategory === 'all' || VALID_CATEGORIES.has(rawCategory as ItemCategory)
          ? (rawCategory as ItemCategory | 'all')
          : 'all';

      const items = listFoundItems({
        status,
        category,
        location: rawLocation,
        query: rawQuery,
      });

      res.json({ items });
    } catch (error) {
      console.error('Failed to list found items:', error);
      res.status(500).json({ error: 'Unable to load found items.' });
    }
  });

  app.post('/api/items/check-duplicate', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const name = readTrimmedString(body.name, 120);
      const category = readTrimmedString(body.category, 40) as ItemCategory;
      const description = readTrimmedString(body.description, 1000);
      const location = readTrimmedString(body.location, 160);
      const dateFound = readTrimmedString(body.dateFound, 20);

      if (name.length < 2 || description.length < 5) {
        res.status(400).json({
          error: 'Item name and description are required to check duplicates.',
        });
        return;
      }

      const existingItems = listFoundItems({ status: 'all' });
      const result = await detectDuplicateFoundItems(
        {
          name,
          category: VALID_CATEGORIES.has(category) ? category : 'Accessories',
          description,
          location,
          dateFound,
        },
        existingItems,
      );

      res.json(result);
    } catch (error) {
      if (error instanceof GeminiServiceError) {
        res.status(error.statusCode).json({
          error: error.message,
          code: error.code,
        });
        return;
      }
      console.error('Duplicate check failed:', error);
      res.status(500).json({
        error: 'Unable to check for duplicate records right now.',
      });
    }
  });

  app.post('/api/items', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const name = readTrimmedString(body.name, 120);
      const category = readTrimmedString(body.category, 40) as ItemCategory;
      const description = readTrimmedString(body.description, 1000);
      const location = readTrimmedString(body.location, 160);
      const dateFound = readTrimmedString(body.dateFound, 20);
      const turnInSpot = readTrimmedString(body.turnInSpot, 160);
      const finderName = readTrimmedString(body.finderName, 80);
      const contactInfo = readTrimmedString(body.contactInfo, 120);

      if (name.length < 2) {
        res.status(400).json({ error: 'Item name must be at least 2 characters.' });
        return;
      }
      if (!VALID_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Please select a valid item category.' });
        return;
      }
      if (description.length < 10) {
        res.status(400).json({
          error: 'Description must be at least 10 characters so owners can identify it.',
        });
        return;
      }
      if (location.length < 2) {
        res.status(400).json({ error: 'Please specify where on campus the item was found.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFound)) {
        res.status(400).json({ error: 'Please provide a valid found date (YYYY-MM-DD).' });
        return;
      }
      if (turnInSpot.length < 2) {
        res.status(400).json({ error: 'Please provide the pickup or turn-in desk location.' });
        return;
      }
      if (finderName.length < 2) {
        res.status(400).json({ error: 'Please enter the finder name.' });
        return;
      }
      if (contactInfo.length < 3) {
        res.status(400).json({ error: 'Please provide a valid campus email or contact.' });
        return;
      }

      const item = createFoundItem({
        name,
        category,
        description,
        location,
        dateFound,
        turnInSpot,
        finderName,
        contactInfo,
      });

      res.status(201).json({ item });
    } catch (error) {
      console.error('Failed to create found item:', error);
      res.status(500).json({ error: 'Failed to save found item to database.' });
    }
  });

  app.patch('/api/items/:id/status', (req: Request, res: Response) => {
    try {
      const id = readTrimmedString(req.params.id, 32);
      const status = readTrimmedString(
        (req.body as Record<string, unknown> | undefined)?.status,
        20,
      ) as ItemStatus;

      if (!id || !VALID_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid item ID or status value.' });
        return;
      }

      const existing = getFoundItemById(id);
      if (!existing) {
        res.status(404).json({ error: 'Found item not found.' });
        return;
      }

      const updated = updateFoundItemStatus(id, status);
      res.json({ item: updated });
    } catch (error) {
      console.error('Failed to update item status:', error);
      res.status(500).json({ error: 'Failed to update item status.' });
    }
  });

  app.post('/api/items/:id/claim', (req: Request, res: Response) => {
    try {
      const itemId = readTrimmedString(req.params.id, 32);
      const existing = getFoundItemById(itemId);
      if (!existing) {
        res.status(404).json({ error: 'Found item not found.' });
        return;
      }
      if (existing.status === 'claimed') {
        res.status(400).json({
          error: 'This item has already been claimed and approved for collection.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const claimantName = readTrimmedString(body.claimantName, 80);
      const studentId = readTrimmedString(body.studentId, 40);
      const claimantContact = readTrimmedString(body.claimantContact, 120);
      const ownershipProof = readTrimmedString(body.ownershipProof, 600);

      if (claimantName.length < 2) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (studentId.length < 4) {
        res.status(400).json({
          error: 'Please provide a valid Student / Campus ID number.',
        });
        return;
      }
      if (claimantContact.length < 4) {
        res.status(400).json({
          error: 'Please provide your campus email or phone number.',
        });
        return;
      }
      if (ownershipProof.length < 12) {
        res.status(400).json({
          error:
            'Please provide specific ownership verification details (at least 12 characters).',
        });
        return;
      }

      const claim = createItemClaim(itemId, {
        claimantName,
        studentId,
        claimantContact,
        ownershipProof,
      });

      const updatedItem = getFoundItemById(itemId);
      res.status(201).json({ claim, item: updatedItem });
    } catch (error) {
      console.error('Failed to submit claim:', error);
      res.status(500).json({ error: 'Unable to submit verification claim.' });
    }
  });

  app.get('/api/claims', (req: Request, res: Response) => {
    try {
      const itemId =
        typeof req.query.itemId === 'string'
          ? readTrimmedString(req.query.itemId, 32)
          : undefined;
      const rawStatus =
        typeof req.query.status === 'string'
          ? req.query.status
          : typeof req.query.verificationStatus === 'string'
            ? req.query.verificationStatus
            : 'all';
      const verificationStatus =
        rawStatus === 'all' ||
        VALID_CLAIM_STATUSES.has(rawStatus as ClaimVerificationStatus)
          ? (rawStatus as ClaimVerificationStatus | 'all')
          : 'all';

      const claims = listItemClaims({ itemId, verificationStatus });
      res.json({ claims });
    } catch (error) {
      console.error('Failed to load claims:', error);
      res.status(500).json({ error: 'Unable to load claim verification queue.' });
    }
  });

  app.patch('/api/claims/:id', (req: Request, res: Response) => {
    try {
      const claimId = readTrimmedString(req.params.id, 32);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const decision = readTrimmedString(body.decision, 20);
      const reviewerNote = readTrimmedString(body.reviewerNote, 300);

      if (decision !== 'approved' && decision !== 'rejected') {
        res.status(400).json({
          error: 'Decision must be either "approved" or "rejected".',
        });
        return;
      }

      const result = resolveItemClaim(claimId, decision, reviewerNote);
      if (!result) {
        res.status(404).json({ error: 'Claim record not found.' });
        return;
      }

      res.json(result);
    } catch (error) {
      console.error('Failed to resolve claim:', error);
      res.status(500).json({ error: 'Unable to update claim verification.' });
    }
  });

  app.get('/api/analytics', (_req: Request, res: Response) => {
    try {
      const analytics = getRecoveryAnalytics();
      res.json(analytics);
    } catch (error) {
      console.error('Failed to compute analytics:', error);
      res.status(500).json({ error: 'Unable to compute recovery analytics.' });
    }
  });

  app.post('/api/match', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      let name = readTrimmedString(body.name, 140);
      let description = readTrimmedString(body.description, 1000);
      const location = readTrimmedString(body.location, 160);
      const language = parseLanguage(body.language);
      const sortBy = parseSortOrder(body.sortBy);
      const rawCategory = readTrimmedString(body.category, 40);
      const category =
        rawCategory && VALID_CATEGORIES.has(rawCategory as ItemCategory)
          ? (rawCategory as ItemCategory)
          : 'all';

      // Support natural single-sentence queries entered into either field
      if (name.length < 2 && description.length >= 8) {
        name = description.slice(0, 80);
      } else if (description.length < 5 && name.length >= 8) {
        description = name;
      }

      if (name.length < 2) {
        res.status(400).json({
          error: 'Please enter the lost item name (at least 2 characters).',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      if (description.length < 5) {
        res.status(400).json({
          error:
            'Please enter a short description of your lost item (at least 5 characters).',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const availableItems = listFoundItems({
        status: 'available',
        category,
      });

      const result = await matchLostItemWithGemini(
        { name, description, location, language, category, sortBy },
        availableItems,
      );

      res.json(result);
    } catch (error) {
      if (error instanceof GeminiServiceError) {
        res.status(error.statusCode).json({
          error: error.message,
          code: error.code,
        });
        return;
      }

      console.error('Unexpected /api/match error:', error);
      res.status(500).json({
        error: 'An unexpected error occurred while running AI matching.',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  app.post('/api/match-image', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const imageBase64 =
        typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
      const mimeType = readTrimmedString(body.mimeType, 60);
      const extraNotes = readTrimmedString(body.extraNotes, 400);
      const location = readTrimmedString(body.location, 160);
      const language = parseLanguage(body.language);

      if (!imageBase64 || !mimeType) {
        res.status(400).json({
          error: 'Please upload an image file (JPEG, PNG, or WebP).',
          code: 'MISSING_IMAGE',
        });
        return;
      }

      const availableItems = listFoundItems({ status: 'available' });
      const result = await matchLostImageWithGemini(
        { imageBase64, mimeType, extraNotes, location, language },
        availableItems,
      );

      res.json(result);
    } catch (error) {
      if (error instanceof GeminiServiceError) {
        res.status(error.statusCode).json({
          error: error.message,
          code: error.code,
        });
        return;
      }

      console.error('Unexpected /api/match-image error:', error);
      res.status(500).json({
        error: 'An unexpected error occurred while analyzing the uploaded image.',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  app.post('/api/assistant', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const message = readTrimmedString(body.message, 600);
      const language = parseLanguage(body.language);

      if (message.length < 2) {
        res.status(400).json({
          error: 'Please enter a message for the CampusFind AI Assistant.',
        });
        return;
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const history: AssistantMessage[] = rawHistory
        .filter(
          (entry): entry is AssistantMessage =>
            typeof entry === 'object' &&
            entry !== null &&
            ((entry as AssistantMessage).role === 'user' ||
              (entry as AssistantMessage).role === 'assistant') &&
            typeof (entry as AssistantMessage).content === 'string',
        )
        .slice(-10);

      const result = await runCampusAssistantTurn(message, history, language);
      res.json(result);
    } catch (error) {
      if (error instanceof GeminiServiceError) {
        res.status(error.statusCode).json({
          error: error.message,
          code: error.code,
        });
        return;
      }
      console.error('Assistant error:', error);
      res.status(500).json({
        error: 'Unable to reach CampusFind AI Assistant right now.',
      });
    }
  });

  return app;
}
