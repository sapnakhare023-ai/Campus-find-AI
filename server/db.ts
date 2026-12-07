import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import type {
  CampusAnalyticsResponse,
  CategoryStat,
  ClaimRecord,
  ClaimVerificationStatus,
  CreateClaimInput,
  CreateFoundItemInput,
  FoundItem,
  ItemCategory,
  ItemStatus,
  LocationStat,
  MonthlyRecoveryStat,
} from '../shared/types.ts';

interface FoundItemRow {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  location: string;
  date_found: string;
  turn_in_spot: string;
  finder_name: string;
  contact_info: string;
  status: ItemStatus;
  image_url: string | null;
  created_at: string;
  pending_claims_count?: number;
}

interface ClaimRow {
  id: string;
  item_id: string;
  item_name?: string;
  item_location?: string;
  turn_in_spot?: string;
  claimant_name: string;
  student_id: string;
  claimant_contact: string;
  ownership_proof: string;
  verification_status: ClaimVerificationStatus;
  reviewer_note: string | null;
  created_at: string;
  resolved_at: string | null;
}

function resolveDatabasePath(): string {
  const localDir = path.resolve(process.cwd(), 'data');
  if (!process.env.VERCEL) {
    try {
      if (!fs.existsSync(localDir)) {
        fs.mkdirSync(localDir, { recursive: true });
      }
      fs.accessSync(localDir, fs.constants.W_OK);
      return path.join(localDir, 'campusfind.db');
    } catch {
      // Fall back to OS temp directory if filesystem is read-only
    }
  }

  const tmpDir = path.join(os.tmpdir(), 'campusfind-data');
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
  }
  return path.join(tmpDir, 'campusfind.db');
}

const DB_PATH = resolveDatabasePath();

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS found_items (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    location TEXT NOT NULL,
    date_found TEXT NOT NULL,
    turn_in_spot TEXT NOT NULL,
    finder_name TEXT NOT NULL,
    contact_info TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'available',
    image_url TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS item_claims (
    id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL,
    claimant_name TEXT NOT NULL,
    student_id TEXT NOT NULL,
    claimant_contact TEXT NOT NULL,
    ownership_proof TEXT NOT NULL,
    verification_status TEXT NOT NULL DEFAULT 'pending',
    reviewer_note TEXT,
    created_at TEXT NOT NULL,
    resolved_at TEXT,
    FOREIGN KEY (item_id) REFERENCES found_items(id)
  );
`);

const SAMPLE_ITEMS: Array<Omit<FoundItem, 'createdAt'>> = [
  {
    id: 'CF-1001',
    name: 'Charcoal 14-Inch Laptop Sleeve & USB-C Charger',
    category: 'Bags & Cases',
    description:
      'Dark charcoal zippered 14-inch padded laptop sleeve containing a white 67W Apple USB-C power adapter and a braided white USB-C cable. Small blue robotics club sticker inside the front pocket.',
    location: 'Main Library — 2nd Floor Quiet Study',
    dateFound: '2026-12-05',
    turnInSpot: 'Main Library Security & Lost-and-Found Desk',
    finderName: 'Maya Lin',
    contactInfo: 'library-desk@campus.edu',
    status: 'available',
    imageUrl: '/src/assets/images/sample_laptop_sleeve_1796627244536.jpg',
  },
  {
    id: 'CF-1002',
    name: 'Matte Black Over-Ear Wireless Headphones in Case',
    category: 'Electronics',
    description:
      'Matte black noise-canceling Bluetooth headphones inside a gray fabric hard-shell zipper case. An anodized orange aluminum carabiner is clipped to the exterior carrying loop.',
    location: 'Student Union — 1st Floor Espresso Bar',
    dateFound: '2026-12-05',
    turnInSpot: 'Student Union Information Counter',
    finderName: 'Jordan Patel',
    contactInfo: 'union-info@campus.edu',
    status: 'available',
    imageUrl: '/src/assets/images/sample_black_headphones_1796627244460.jpg',
  },
  {
    id: 'CF-1003',
    name: 'Navy University Lanyard with Keys & Tracking Tag',
    category: 'Keys & IDs',
    description:
      'Woven navy blue campus lanyard holding three silver dorm/office keys, one small brass padlock key, and a white round Bluetooth item tracker inside a clear silicone ring.',
    location: 'Engineering Hall — Ground Atrium Seating',
    dateFound: '2026-12-04',
    turnInSpot: 'Engineering Hall Dean’s Office Reception',
    finderName: 'Prof. David Kim',
    contactInfo: 'eng-frontdesk@campus.edu',
    status: 'available',
    imageUrl: '/src/assets/images/sample_keychain_lanyard_1796627245366.jpg',
  },
  {
    id: 'CF-1004',
    name: 'Cobalt Blue 32oz Insulated Water Bottle',
    category: 'Personal Gear',
    description:
      'Matte cobalt blue 32oz Hydro Flask stainless steel bottle with black wide-mouth chug cap. Covered with "Trail & Summit" mountain sticker, Yosemite National Park bear badge, and Leave No Trace decal.',
    location: 'Campus Recreation Center — Basketball Courts',
    dateFound: '2026-12-04',
    turnInSpot: 'Rec Center Member Services Desk',
    finderName: 'Alex Rivera',
    contactInfo: 'reccenter@campus.edu',
    status: 'available',
    imageUrl: '/src/assets/images/sample_blue_bottle_1796627247624.jpg',
  },
  {
    id: 'CF-1005',
    name: 'Organic Chemistry Hardcover & TI-84 Graphing Calculator',
    category: 'Books & Notes',
    description:
      'Hardcover Organic Chemistry (Wade & Simek, 9th Edition) heavily annotated with labeled yellow sticky page tabs (SN2, NMR, Carbocations) alongside a black TI-84 Plus CE graphing calculator.',
    location: 'Science Hall — Lecture Room 204',
    dateFound: '2026-12-03',
    turnInSpot: 'Science Hall Chemistry Stockroom Window',
    finderName: 'Elena Vance',
    contactInfo: 'chem-office@campus.edu',
    status: 'available',
    imageUrl: '/src/assets/images/sample_textbook_calc_1796627245731.jpg',
  },
];

function maskPersonalContact(contact: string): string {
  const trimmed = contact.trim();
  if (!trimmed) return 'Verify via Campus Desk';

  const institutionalPrefixes = [
    'library-desk@',
    'union-info@',
    'eng-frontdesk@',
    'reccenter@',
    'chem-office@',
    'lostandfound@',
    'security@',
  ];
  if (institutionalPrefixes.some((prefix) => trimmed.toLowerCase().startsWith(prefix))) {
    return trimmed;
  }

  const atIdx = trimmed.indexOf('@');
  if (atIdx > 1) {
    const local = trimmed.slice(0, atIdx);
    const domain = trimmed.slice(atIdx);
    return `${local[0]}***${local.length > 2 ? local[local.length - 1] : ''}${domain} (protected)`;
  }

  if (trimmed.length >= 4) {
    return `${trimmed.slice(0, 2)}••••${trimmed.slice(-2)} (protected)`;
  }
  return 'Protected (verify via Pickup Desk)';
}

function maskFinderName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? 'Campus Finder';
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

function maskStudentId(studentId: string): string {
  const clean = studentId.trim();
  if (clean.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(2, clean.length - 4))}${clean.slice(-4)}`;
}

function mapRowToPublicItem(row: FoundItemRow): FoundItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    location: row.location,
    dateFound: row.date_found,
    turnInSpot: row.turn_in_spot,
    finderName: maskFinderName(row.finder_name),
    contactInfo: maskPersonalContact(row.contact_info),
    status: row.status,
    imageUrl: row.image_url,
    createdAt: row.created_at,
    pendingClaimsCount: Number(row.pending_claims_count ?? 0),
  };
}

function mapClaimRowToPublic(row: ClaimRow): ClaimRecord {
  return {
    id: row.id,
    itemId: row.item_id,
    itemName: row.item_name ?? row.item_id,
    itemLocation: row.item_location ?? '',
    turnInSpot: row.turn_in_spot ?? '',
    claimantName: maskFinderName(row.claimant_name),
    studentIdMasked: maskStudentId(row.student_id),
    ownershipProof: row.ownership_proof,
    verificationStatus: row.verification_status,
    reviewerNote: row.reviewer_note,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
  };
}

function seedInitialItems(): void {
  const countRow = db
    .prepare('SELECT COUNT(*) as count FROM found_items')
    .get() as { count: number };

  if (countRow.count > 0) {
    return;
  }

  const insertStmt = db.prepare(`
    INSERT INTO found_items (
      id, name, category, description, location, date_found,
      turn_in_spot, finder_name, contact_info, status, image_url, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const now = Date.now();
  const insertMany = db.transaction((items: typeof SAMPLE_ITEMS) => {
    items.forEach((item, index) => {
      const createdAt = new Date(now - (items.length - index) * 3600_000).toISOString();
      insertStmt.run(
        item.id,
        item.name,
        item.category,
        item.description,
        item.location,
        item.dateFound,
        item.turnInSpot,
        item.finderName,
        item.contactInfo,
        item.status,
        item.imageUrl,
        createdAt,
      );
    });
  });

  insertMany(SAMPLE_ITEMS);
}

seedInitialItems();

export function listFoundItems(filters?: {
  status?: ItemStatus | 'all';
  category?: ItemCategory | 'all';
  location?: string;
  query?: string;
}): FoundItem[] {
  const conditions: string[] = [];
  const params: string[] = [];

  if (filters?.status && filters.status !== 'all') {
    conditions.push('fi.status = ?');
    params.push(filters.status);
  }

  if (filters?.category && filters.category !== 'all') {
    conditions.push('fi.category = ?');
    params.push(filters.category);
  }

  if (filters?.location && filters.location !== 'all' && filters.location.trim().length > 0) {
    conditions.push('fi.location LIKE ?');
    params.push(`%${filters.location.trim()}%`);
  }

  if (filters?.query && filters.query.trim().length > 0) {
    const pattern = `%${filters.query.trim()}%`;
    conditions.push(
      '(fi.name LIKE ? OR fi.description LIKE ? OR fi.location LIKE ? OR fi.id LIKE ?)',
    );
    params.push(pattern, pattern, pattern, pattern);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT
      fi.*,
      (
        SELECT COUNT(*)
        FROM item_claims ic
        WHERE ic.item_id = fi.id AND ic.verification_status = 'pending'
      ) AS pending_claims_count
    FROM found_items fi
    ${whereClause}
    ORDER BY fi.created_at DESC
  `;

  const rows = db.prepare(sql).all(...params) as FoundItemRow[];
  return rows.map(mapRowToPublicItem);
}

export function getFoundItemById(id: string): FoundItem | null {
  const row = db
    .prepare(
      `
      SELECT
        fi.*,
        (
          SELECT COUNT(*)
          FROM item_claims ic
          WHERE ic.item_id = fi.id AND ic.verification_status = 'pending'
        ) AS pending_claims_count
      FROM found_items fi
      WHERE fi.id = ?
    `,
    )
    .get(id) as FoundItemRow | undefined;
  return row ? mapRowToPublicItem(row) : null;
}

function generateNextId(table: 'found_items' | 'item_claims', prefix: 'CF' | 'CLM'): string {
  const rows = db.prepare(`SELECT id FROM ${table}`).all() as Array<{ id: string }>;
  const regex = new RegExp(`^${prefix}-(\\d+)$`);
  let maxNum = 1000;
  for (const row of rows) {
    const match = regex.exec(row.id);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `${prefix}-${maxNum + 1}`;
}

export function createFoundItem(input: CreateFoundItemInput): FoundItem {
  const id = generateNextId('found_items', 'CF');
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO found_items (
      id, name, category, description, location, date_found,
      turn_in_spot, finder_name, contact_info, status, image_url, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'available', NULL, ?)
  `).run(
    id,
    input.name,
    input.category,
    input.description,
    input.location,
    input.dateFound,
    input.turnInSpot,
    input.finderName,
    input.contactInfo,
    createdAt,
  );

  const created = getFoundItemById(id);
  if (!created) {
    throw new Error('Failed to retrieve newly created item from database.');
  }
  return created;
}

export function updateFoundItemStatus(
  id: string,
  status: ItemStatus,
): FoundItem | null {
  const result = db
    .prepare('UPDATE found_items SET status = ? WHERE id = ?')
    .run(status, id);

  if (result.changes === 0) {
    return null;
  }
  return getFoundItemById(id);
}

export function createItemClaim(
  itemId: string,
  input: CreateClaimInput,
): ClaimRecord {
  const id = generateNextId('item_claims', 'CLM');
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO item_claims (
      id, item_id, claimant_name, student_id, claimant_contact,
      ownership_proof, verification_status, reviewer_note, created_at, resolved_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'pending', NULL, ?, NULL)
  `).run(
    id,
    itemId,
    input.claimantName,
    input.studentId,
    input.claimantContact,
    input.ownershipProof,
    createdAt,
  );

  const row = db
    .prepare(
      `
      SELECT ic.*, fi.name AS item_name, fi.location AS item_location, fi.turn_in_spot
      FROM item_claims ic
      JOIN found_items fi ON fi.id = ic.item_id
      WHERE ic.id = ?
    `,
    )
    .get(id) as ClaimRow;

  return mapClaimRowToPublic(row);
}

export function listItemClaims(filters?: {
  itemId?: string;
  verificationStatus?: ClaimVerificationStatus | 'all';
}): ClaimRecord[] {
  const conditions: string[] = [];
  const params: string[] = [];

  if (filters?.itemId) {
    conditions.push('ic.item_id = ?');
    params.push(filters.itemId);
  }

  if (filters?.verificationStatus && filters.verificationStatus !== 'all') {
    conditions.push('ic.verification_status = ?');
    params.push(filters.verificationStatus);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `
      SELECT ic.*, fi.name AS item_name, fi.location AS item_location, fi.turn_in_spot
      FROM item_claims ic
      JOIN found_items fi ON fi.id = ic.item_id
      ${whereClause}
      ORDER BY ic.created_at DESC
    `,
    )
    .all(...params) as ClaimRow[];

  return rows.map(mapClaimRowToPublic);
}

export function resolveItemClaim(
  claimId: string,
  decision: 'approved' | 'rejected',
  reviewerNote?: string,
): { claim: ClaimRecord; item: FoundItem } | null {
  const existing = db
    .prepare('SELECT * FROM item_claims WHERE id = ?')
    .get(claimId) as ClaimRow | undefined;

  if (!existing) {
    return null;
  }

  const resolvedAt = new Date().toISOString();
  const applyResolution = db.transaction(() => {
    db.prepare(
      `
      UPDATE item_claims
      SET verification_status = ?, reviewer_note = ?, resolved_at = ?
      WHERE id = ?
    `,
    ).run(decision, reviewerNote?.trim() || null, resolvedAt, claimId);

    if (decision === 'approved') {
      db.prepare(`UPDATE found_items SET status = 'claimed' WHERE id = ?`).run(
        existing.item_id,
      );
      db.prepare(
        `
        UPDATE item_claims
        SET verification_status = 'rejected',
            reviewer_note = COALESCE(reviewer_note, 'Another verified claim was approved for this item.'),
            resolved_at = ?
        WHERE item_id = ? AND id != ? AND verification_status = 'pending'
      `,
      ).run(resolvedAt, existing.item_id, claimId);
    }
  });

  applyResolution();

  const updatedRow = db
    .prepare(
      `
      SELECT ic.*, fi.name AS item_name, fi.location AS item_location, fi.turn_in_spot
      FROM item_claims ic
      JOIN found_items fi ON fi.id = ic.item_id
      WHERE ic.id = ?
    `,
    )
    .get(claimId) as ClaimRow;

  const updatedItem = getFoundItemById(existing.item_id);
  if (!updatedItem) {
    throw new Error('Item associated with claim was not found.');
  }

  return {
    claim: mapClaimRowToPublic(updatedRow),
    item: updatedItem,
  };
}

export function getRecoveryAnalytics(): CampusAnalyticsResponse {
  const totals = db
    .prepare(
      `
      SELECT
        COUNT(*) AS total_found,
        SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) AS total_returned,
        SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS total_available
      FROM found_items
    `,
    )
    .get() as {
    total_found: number;
    total_returned: number | null;
    total_available: number | null;
  };

  const claimTotals = db
    .prepare(
      `
      SELECT
        SUM(CASE WHEN verification_status = 'pending' THEN 1 ELSE 0 END) AS pending_claims,
        SUM(CASE WHEN verification_status = 'approved' THEN 1 ELSE 0 END) AS approved_claims
      FROM item_claims
    `,
    )
    .get() as {
    pending_claims: number | null;
    approved_claims: number | null;
  };

  const categoryRows = db
    .prepare(
      `
      SELECT
        category,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) AS returned,
        SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available
      FROM found_items
      GROUP BY category
      ORDER BY total DESC, category ASC
    `,
    )
    .all() as Array<{
    category: ItemCategory;
    total: number;
    returned: number | null;
    available: number | null;
  }>;

  const locationRows = db
    .prepare(
      `
      SELECT location, COUNT(*) AS count
      FROM found_items
      GROUP BY location
      ORDER BY count DESC, location ASC
      LIMIT 8
    `,
    )
    .all() as Array<{ location: string; count: number }>;

  const monthlyRows = db
    .prepare(
      `
      SELECT
        substr(date_found, 1, 7) AS month,
        COUNT(*) AS found_count,
        SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) AS returned_count
      FROM found_items
      WHERE length(date_found) >= 7
      GROUP BY substr(date_found, 1, 7)
      ORDER BY month DESC
      LIMIT 12
    `,
    )
    .all() as Array<{
    month: string;
    found_count: number;
    returned_count: number | null;
  }>;

  const totalFoundItems = Number(totals.total_found ?? 0);
  const totalReturnedItems = Number(totals.total_returned ?? 0);
  const availableItems = Number(totals.total_available ?? 0);

  const topCategories: CategoryStat[] = categoryRows.map((r) => ({
    category: r.category,
    total: Number(r.total ?? 0),
    returned: Number(r.returned ?? 0),
    available: Number(r.available ?? 0),
  }));

  const frequentLocations: LocationStat[] = locationRows.map((r) => ({
    location: r.location,
    count: Number(r.count ?? 0),
  }));

  const monthlyStats: MonthlyRecoveryStat[] = monthlyRows
    .map((r) => ({
      month: r.month,
      foundCount: Number(r.found_count ?? 0),
      returnedCount: Number(r.returned_count ?? 0),
    }))
    .reverse();

  return {
    totalFoundItems,
    totalReturnedItems,
    availableItems,
    pendingClaims: Number(claimTotals.pending_claims ?? 0),
    approvedClaims: Number(claimTotals.approved_claims ?? 0),
    recoveryRatePercent:
      totalFoundItems > 0
        ? Math.round((totalReturnedItems / totalFoundItems) * 100)
        : 0,
    topCategories,
    frequentLocations,
    monthlyStats,
  };
}
