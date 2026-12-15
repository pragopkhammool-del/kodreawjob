import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  aiGenerations,
  categories,
  contacts,
  coupons,
  downloadLogs,
  linkClicks,
  newsletterSubscribers,
  orderItems,
  orders,
  paymentsSettings,
  products,
  qrCodes,
  reviews,
  siteSettings,
  siteVisitors,
  users,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  AuthRequest,
  hashPasscodeScrypt,
  optionalAuth,
  requireAdminSession,
  requireAuth,
  signAdminSessionToken,
  verifyEnvPasscode,
  verifyPasscodeScrypt,
} from './src/middleware/auth.ts';
import {
  generateAdminSalesReportBuffer,
  generateProductWorkbookBuffer,
} from './src/services/excelGenerator.ts';
import { generateLibraryTemplateBuffer } from './src/services/libraryExcelGenerator.ts';
import {
  generateCustomPayrollTaxWorkbook,
  generateExpatGrossUpWorkbook,
  generatePayrollTaxTemplateBuffer,
} from './src/services/payrollTaxExcelGenerator.ts';
import { generateArticleFileBuffer } from './src/services/ewfExcelGenerator.ts';
import {
  generateWhtSummaryWorkbook,
  WhtSummaryExportRow,
} from './src/services/whtSummaryExcelGenerator.ts';
import {
  chatMarketplaceAssistant,
  generateProductDescriptionAI,
  solveTechnicalProblem,
  SolverDomain,
} from './src/services/gemini.ts';
import { generatePromptPayQrDataUrl } from './src/services/promptpay.ts';
import { createErpRouter } from './src/routes/erpRouter.ts';
import { createPushRouter } from './src/routes/pushRouter.ts';

const PORT = 3000;
const STORAGE_ROOT = path.resolve(process.cwd(), 'storage');
const PRODUCTS_STORAGE_DIR = path.resolve(STORAGE_ROOT, 'products');
const SLIPS_STORAGE_DIR = path.resolve(STORAGE_ROOT, 'slips');
const COMMUNITY_STORAGE_DIR = path.resolve(STORAGE_ROOT, 'community');
const QR_STORAGE_DIR = path.resolve(STORAGE_ROOT, 'qr');

for (const dir of [
  STORAGE_ROOT,
  PRODUCTS_STORAGE_DIR,
  SLIPS_STORAGE_DIR,
  COMMUNITY_STORAGE_DIR,
  QR_STORAGE_DIR,
]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const excelUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRODUCTS_STORAGE_DIR),
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}-${safeName}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.xlsx', '.xlsm', '.xls', '.csv'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('อนุญาตเฉพาะไฟล์ Excel (.xlsx, .xlsm, .xls, .csv) เท่านั้น'));
    }
  },
});

const slipUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, SLIPS_STORAGE_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `slip-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('อนุญาตเฉพาะไฟล์รูปภาพสลิปเท่านั้น'));
    }
  },
});

const communityUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, COMMUNITY_STORAGE_DIR),
    filename: (_req, file, cb) => {
      const rawExt = path.extname(file.originalname).toLowerCase();
      const safeExt = /^[.a-z0-9]{1,10}$/.test(rawExt) ? rawExt : '.bin';
      cb(null, `comm-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isImage = file.mimetype.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext);
    const isAudio = file.mimetype.startsWith('audio/') || ['.webm', '.mp3', '.m4a', '.ogg', '.wav'].includes(ext);
    const isDoc = [
      '.xlsx', '.xls', '.csv', '.doc', '.docx', '.pdf', '.txt', '.zip', '.rar'
    ].includes(ext) || [
      'application/vnd.openxmlformats-officedocument',
      'application/msword',
      'application/vnd.ms-excel',
      'application/pdf',
      'text/',
    ].some(prefix => file.mimetype.includes(prefix));

    if (isImage || isAudio || isDoc) {
      cb(null, true);
    } else {
      cb(new Error('อนุญาตเฉพาะไฟล์รูปภาพ, เสียง, Excel (.xlsx, .xls) และ Word/PDF (.doc, .docx, .pdf) ขนาดไม่เกิน 5 MB เท่านั้น'));
    }
  },
});

const qrUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, QR_STORAGE_DIR),
    filename: (_req, file, cb) => {
      const rawExt = path.extname(file.originalname).toLowerCase();
      const safeExt = ['.png', '.jpg', '.jpeg', '.webp'].includes(rawExt) ? rawExt : '.png';
      cb(null, `qr-${Date.now()}-${crypto.randomBytes(5).toString('hex')}${safeExt}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('อนุญาตเฉพาะไฟล์รูปภาพ QR Code (.png, .jpg, .webp) เท่านั้น'));
    }
  },
});

const adminLoginAttempts = new Map<string, { count: number; resetAt: number }>();

const DEFAULT_THEME_CONFIG = {
  presetId: 'orange-pastel',
  name: 'Orange Light พาสเทล (ค่าเริ่มต้น)',
  primaryColor: '#F97316',
  primaryHover: '#EA580C',
  bgLight: '#FFF7ED',
  surfaceLight: '#FFEDD5',
  darkAccent: '#231915',
};

function sanitizeHexColor(value: unknown, fallback: string): string {
  const s = String(value || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : fallback;
}

function sanitizeFileAccess(baseDir: string, targetPath: string): string | null {
  const resolved = path.resolve(baseDir, path.basename(targetPath));
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'กดแล้วจบ · Kodraewjob Digital Marketplace' });
  });

  // 20-System SaaS Business ERP + VBA Download Routes
  app.use(createErpRouter());

  // Background Desktop & Mobile Web Push (VAPID) Routes
  app.use('/api/push', createPushRouter());

  // Unique Website Visitor Counter (no increment on page refresh)
  app.post('/api/analytics/visit', async (req, res) => {
    try {
      const tokenInput = String(req.body?.visitorToken || '').trim();
      const rawIdentifier =
        tokenInput.length >= 8
          ? `tok:${tokenInput}`
          : `net:${req.ip || 'unknown'}:${req.get('user-agent') || 'ua'}`;
      const visitorKey = crypto.createHash('sha256').update(rawIdentifier).digest('hex');

      await db
        .insert(siteVisitors)
        .values({ visitorKey })
        .onConflictDoNothing({ target: siteVisitors.visitorKey });

      const countRows = await db
        .select({ value: sql<number>`count(*)::int` })
        .from(siteVisitors);

      res.json({ uniqueVisitors: Number(countRows[0]?.value || 0) });
    } catch (error) {
      console.error('Visitor tracking error:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกสถิติผู้เข้าชมได้' });
    }
  });

  app.get('/api/analytics/visitors', async (_req, res) => {
    try {
      const countRows = await db
        .select({ value: sql<number>`count(*)::int` })
        .from(siteVisitors);
      res.json({ uniqueVisitors: Number(countRows[0]?.value || 0) });
    } catch {
      res.json({ uniqueVisitors: 0 });
    }
  });

  // Community Forum Media Upload (Images up to 5MB, Audio up to 10MB)
  app.post('/api/community/upload', requireAuth, (req, res) => {
    communityUpload.single('file')(req, res, (err: any) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'อัปโหลดไฟล์ไม่สำเร็จ' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });
      }
      if (req.file.mimetype.startsWith('image/') && req.file.size > 5 * 1024 * 1024) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: 'รูปภาพต้องมีขนาดไม่เกิน 5 MB' });
      }
      return res.json({
        url: `/uploads/community/${req.file.filename}`,
        mimeType: req.file.mimetype,
        size: req.file.size,
      });
    });
  });

  // Serve community uploads safely with path confinement
  app.get('/uploads/community/:filename', (req, res) => {
    const safePath = sanitizeFileAccess(COMMUNITY_STORAGE_DIR, req.params.filename);
    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({ error: 'ไม่พบไฟล์ที่ต้องการ' });
    }
    return res.sendFile(safePath);
  });

  // Serve admin-uploaded QR codes safely with path confinement
  app.get('/uploads/qr/:filename', (req, res) => {
    const safePath = sanitizeFileAccess(QR_STORAGE_DIR, req.params.filename);
    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({ error: 'ไม่พบรูปภาพ QR Code' });
    }
    return res.sendFile(safePath);
  });

  // Public Site Config (theme colors + active QR codes — never leaks passcode hashes)
  app.get('/api/site-config', async (_req, res) => {
    try {
      await ensureSeeded();
      const [themeRows, qrRows] = await Promise.all([
        db.select().from(siteSettings).where(eq(siteSettings.key, 'theme_config')).limit(1),
        db.select().from(qrCodes).where(eq(qrCodes.isActive, true)).orderBy(qrCodes.id),
      ]);
      let theme = DEFAULT_THEME_CONFIG;
      if (themeRows[0]?.valueJson) {
        try {
          theme = { ...DEFAULT_THEME_CONFIG, ...JSON.parse(themeRows[0].valueJson) };
        } catch {
          theme = DEFAULT_THEME_CONFIG;
        }
      }
      res.json({ theme, qrCodes: qrRows });
    } catch (error) {
      console.error('Failed to load site config:', error);
      res.json({ theme: DEFAULT_THEME_CONFIG, qrCodes: [] });
    }
  });

  // Real Link Click Tracking
  app.post('/api/analytics/click', async (req, res) => {
    try {
      const linkKey = String(req.body?.linkKey || '').trim().slice(0, 80);
      const label = String(req.body?.label || '').trim().slice(0, 160);
      const targetUrl = String(req.body?.targetUrl || '').trim().slice(0, 500);
      const visitorToken = String(req.body?.visitorToken || '').trim();

      if (!linkKey || !label || !targetUrl) {
        return res.status(400).json({ error: 'ข้อมูลลิงก์ไม่ครบถ้วน' });
      }

      const visitorKey = visitorToken
        ? crypto.createHash('sha256').update(`tok:${visitorToken}`).digest('hex')
        : crypto
            .createHash('sha256')
            .update(`net:${req.ip || 'unknown'}:${req.get('user-agent') || 'ua'}`)
            .digest('hex');

      await db.insert(linkClicks).values({
        linkKey,
        label,
        targetUrl,
        visitorKey,
      });

      res.json({ ok: true });
    } catch (error) {
      console.error('Link click tracking error:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกการคลิกลิงก์ได้' });
    }
  });

  // Persistent Like Counter (batched read + deduplicated per-visitor toggle)
  app.get('/api/likes', async (req, res) => {
    try {
      const rawKeys = String(req.query.keys || '').trim();
      if (!rawKeys) {
        return res.json({ counts: {}, liked: {} });
      }
      const validKeys = Array.from(
        new Set(
          rawKeys
            .split(',')
            .map((k) => k.trim())
            .filter((k) => /^[a-zA-Z0-9:_-]{1,72}$/.test(k))
            .slice(0, 60)
        )
      );
      if (validKeys.length === 0) {
        return res.json({ counts: {}, liked: {} });
      }

      const visitorToken = String(req.query.visitorToken || '').trim();
      const visitorKey = visitorToken
        ? crypto.createHash('sha256').update(`tok:${visitorToken}`).digest('hex')
        : crypto
            .createHash('sha256')
            .update(`net:${req.ip || 'unknown'}:${req.get('user-agent') || 'ua'}`)
            .digest('hex');

      const dbKeys = validKeys.map((k) => `like:${k}`);
      const rows = await db
        .select({
          linkKey: linkClicks.linkKey,
          visitorKey: linkClicks.visitorKey,
        })
        .from(linkClicks)
        .where(inArray(linkClicks.linkKey, dbKeys));

      const countSets = new Map<string, Set<string>>();
      const liked: Record<string, boolean> = {};
      for (const k of validKeys) {
        countSets.set(k, new Set<string>());
        liked[k] = false;
      }

      for (const row of rows) {
        const shortKey = row.linkKey.startsWith('like:') ? row.linkKey.slice(5) : row.linkKey;
        const set = countSets.get(shortKey);
        if (!set) continue;
        const vk = row.visitorKey || 'anon';
        set.add(vk);
        if (vk === visitorKey) {
          liked[shortKey] = true;
        }
      }

      const counts: Record<string, number> = {};
      for (const k of validKeys) {
        counts[k] = countSets.get(k)?.size || 0;
      }

      res.json({ counts, liked });
    } catch (error) {
      console.error('Failed to load likes:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดยอดถูกใจได้' });
    }
  });

  app.post('/api/likes/toggle', async (req, res) => {
    try {
      const key = String(req.body?.key || '').trim();
      if (!/^[a-zA-Z0-9:_-]{1,72}$/.test(key)) {
        return res.status(400).json({ error: 'รหัสรายการไม่ถูกต้อง' });
      }
      const label = String(req.body?.label || key).trim().slice(0, 140);
      const visitorToken = String(req.body?.visitorToken || '').trim();
      const visitorKey = visitorToken
        ? crypto.createHash('sha256').update(`tok:${visitorToken}`).digest('hex')
        : crypto
            .createHash('sha256')
            .update(`net:${req.ip || 'unknown'}:${req.get('user-agent') || 'ua'}`)
            .digest('hex');

      const dbKey = `like:${key}`;
      const existing = await db
        .select({ id: linkClicks.id })
        .from(linkClicks)
        .where(and(eq(linkClicks.linkKey, dbKey), eq(linkClicks.visitorKey, visitorKey)))
        .limit(1);

      let liked = false;
      if (existing.length > 0) {
        await db
          .delete(linkClicks)
          .where(and(eq(linkClicks.linkKey, dbKey), eq(linkClicks.visitorKey, visitorKey)));
        liked = false;
      } else {
        await db.insert(linkClicks).values({
          linkKey: dbKey,
          label: `ถูกใจ: ${label}`,
          targetUrl: `like://${key}`,
          visitorKey,
        });
        liked = true;
      }

      const allForKey = await db
        .select({ visitorKey: linkClicks.visitorKey })
        .from(linkClicks)
        .where(eq(linkClicks.linkKey, dbKey));

      const uniqueVoters = new Set(allForKey.map((r) => r.visitorKey || 'anon'));
      res.json({ ok: true, key, liked, count: uniqueVoters.size });
    } catch (error) {
      console.error('Toggle like error:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกการถูกใจได้' });
    }
  });

  // Categories
  app.get('/api/categories', async (_req, res) => {
    try {
      await ensureSeeded();
      const rows = await db.select().from(categories).orderBy(categories.id);
      res.json(rows);
    } catch (error) {
      console.error('Failed to load categories:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดหมวดหมู่สินค้าได้' });
    }
  });

  // Products catalog with filter, search, sort, pagination
  app.get('/api/products', async (req, res) => {
    try {
      await ensureSeeded();
      const level = typeof req.query.level === 'string' ? req.query.level : '';
      const categorySlug = typeof req.query.category === 'string' ? req.query.category : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'popular';
      const featured = req.query.featured === 'true';
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '12'), 10) || 12));

      const allCategories = await db.select().from(categories);
      const categoryBySlug = new Map(allCategories.map((c) => [c.slug, c]));
      const categoryById = new Map(allCategories.map((c) => [c.id, c]));

      const conditions = [eq(products.status, 'active')];
      if (level && ['free', 'standard', 'advanced'].includes(level)) {
        conditions.push(eq(products.level, level));
      }
      if (categorySlug && categoryBySlug.has(categorySlug)) {
        conditions.push(eq(products.categoryId, categoryBySlug.get(categorySlug)!.id));
      }
      if (featured) {
        conditions.push(eq(products.isFeatured, true));
      }
      if (search) {
        conditions.push(
          or(
            ilike(products.title, `%${search}%`),
            ilike(products.description, `%${search}%`)
          )!
        );
      }

      let orderClause = desc(products.downloadCount);
      if (sort === 'price_asc') orderClause = sql`${products.price} ASC`;
      else if (sort === 'price_desc') orderClause = sql`${products.price} DESC`;
      else if (sort === 'newest') orderClause = desc(products.createdAt);
      else if (sort === 'rating') orderClause = desc(products.ratingAvg);

      const allMatched = await db
        .select()
        .from(products)
        .where(and(...conditions))
        .orderBy(orderClause, desc(products.isFeatured), asc(products.id));

      const total = allMatched.length;
      const offset = (page - 1) * limit;
      const paged = allMatched.slice(offset, offset + limit).map((p) => {
        const cat = categoryById.get(p.categoryId);
        return {
          ...p,
          categoryName: cat?.name || 'Excel Templates',
          categorySlug: cat?.slug || 'excel',
          features: p.featuresJson ? JSON.parse(p.featuresJson) : [],
        };
      });

      res.json({
        items: paged,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      });
    } catch (error) {
      console.error('Failed to query products:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดรายการสินค้าได้' });
    }
  });

  // Single product detail + reviews
  app.get('/api/products/:slug', async (req, res) => {
    try {
      await ensureSeeded();
      const slug = req.params.slug;
      const found = await db
        .select()
        .from(products)
        .where(eq(products.slug, slug))
        .limit(1);

      if (found.length === 0) {
        return res.status(404).json({ error: 'ไม่พบเทมเพลตที่ต้องการ' });
      }

      const product = found[0];
      const cat = await db
        .select()
        .from(categories)
        .where(eq(categories.id, product.categoryId))
        .limit(1);

      const productReviews = await db
        .select()
        .from(reviews)
        .where(eq(reviews.productId, product.id))
        .orderBy(desc(reviews.createdAt));

      res.json({
        ...product,
        categoryName: cat[0]?.name || 'Excel Templates',
        categorySlug: cat[0]?.slug || 'excel',
        features: product.featuresJson ? JSON.parse(product.featuresJson) : [],
        reviews: productReviews,
      });
    } catch (error) {
      console.error('Failed to get product detail:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดรายละเอียดสินค้าได้' });
    }
  });

  // Post review (requires auth)
  app.post('/api/products/:slug/reviews', requireAuth, async (req: AuthRequest, res) => {
    try {
      const slug = req.params.slug;
      const rating = Number(req.body.rating);
      const comment = String(req.body.comment || '').trim();

      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'กรุณาให้คะแนน 1-5 ดาว' });
      }
      if (comment.length < 4) {
        return res.status(400).json({ error: 'กรุณาเขียนความคิดเห็นอย่างน้อย 4 ตัวอักษร' });
      }

      const prod = await db
        .select()
        .from(products)
        .where(eq(products.slug, slug))
        .limit(1);

      if (prod.length === 0) {
        return res.status(404).json({ error: 'ไม่พบสินค้า' });
      }

      // Check if user purchased this product
      const purchased = await db
        .select()
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .where(
          and(
            eq(orderItems.productId, prod[0].id),
            eq(orders.userUid, req.dbUser!.uid),
            eq(orders.status, 'paid')
          )
        )
        .limit(1);

      const inserted = await db
        .insert(reviews)
        .values({
          productId: prod[0].id,
          userId: req.dbUser!.id,
          authorName: req.dbUser!.name,
          rating,
          comment,
          verifiedPurchase: purchased.length > 0 || prod[0].price === 0,
        })
        .returning();

      // Recalculate rating average
      const allRevs = await db
        .select()
        .from(reviews)
        .where(eq(reviews.productId, prod[0].id));
      const avg =
        allRevs.reduce((acc, r) => acc + r.rating, 0) / Math.max(1, allRevs.length);
      await db
        .update(products)
        .set({ ratingAvg: Number(avg.toFixed(1)) })
        .where(eq(products.id, prod[0].id));

      res.status(201).json(inserted[0]);
    } catch (error) {
      console.error('Review creation error:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกรีวิวได้' });
    }
  });

  // Coupon validation
  app.post('/api/coupons/validate', async (req, res) => {
    try {
      await ensureSeeded();
      const code = String(req.body.code || '').trim().toUpperCase();
      const subtotal = Number(req.body.subtotal || 0);

      if (!code) {
        return res.status(400).json({ error: 'กรุณากรอกรหัสคูปอง' });
      }

      const found = await db
        .select()
        .from(coupons)
        .where(eq(coupons.code, code))
        .limit(1);

      if (found.length === 0) {
        return res.status(404).json({ error: 'ไม่พบรหัสคูปองนี้' });
      }

      const coupon = found[0];
      if (coupon.usedCount >= coupon.usageLimit) {
        return res.status(400).json({ error: 'คูปองนี้ถูกใช้ครบสิทธิ์แล้ว' });
      }
      if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
        return res.status(400).json({ error: 'คูปองหมดอายุแล้ว' });
      }

      const discountAmount =
        coupon.discountType === 'percent'
          ? Math.round((subtotal * coupon.discountValue) / 100)
          : Math.min(subtotal, coupon.discountValue);

      res.json({
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount,
      });
    } catch (error) {
      console.error('Coupon validate error:', error);
      res.status(500).json({ error: 'ไม่สามารถตรวจสอบคูปองได้' });
    }
  });

  // Create order & generate PromptPay QR + download tokens
  app.post('/api/orders', optionalAuth, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      const {
        productIds,
        customerName,
        customerEmail,
        customerPhone,
        paymentMethod,
        couponCode,
      } = req.body as {
        productIds: number[];
        customerName: string;
        customerEmail: string;
        customerPhone?: string;
        paymentMethod: string;
        couponCode?: string;
      };

      if (!Array.isArray(productIds) || productIds.length === 0) {
        return res.status(400).json({ error: 'กรุณาเลือกสินค้าอย่างน้อย 1 รายการ' });
      }

      const name = String(customerName || req.dbUser?.name || '').trim();
      const email = String(customerEmail || req.dbUser?.email || '').trim();
      if (!name || !email) {
        return res.status(400).json({ error: 'กรุณากรอกชื่อและอีเมลผู้รับไฟล์' });
      }

      const uniqueIds = Array.from(new Set(productIds.map((id) => Number(id)).filter((n) => n > 0)));
      const allProducts = await db.select().from(products);
      const selectedProducts = allProducts.filter((p) => uniqueIds.includes(p.id));

      if (selectedProducts.length === 0) {
        return res.status(400).json({ error: 'ไม่พบรายการสินค้าที่เลือก' });
      }

      const subtotal = selectedProducts.reduce((sum, p) => sum + p.price, 0);
      let discountAmount = 0;
      let appliedCoupon: string | null = null;

      if (couponCode && subtotal > 0) {
        const foundCoupon = await db
          .select()
          .from(coupons)
          .where(eq(coupons.code, String(couponCode).trim().toUpperCase()))
          .limit(1);
        if (foundCoupon.length > 0 && foundCoupon[0].usedCount < foundCoupon[0].usageLimit) {
          const c = foundCoupon[0];
          discountAmount =
            c.discountType === 'percent'
              ? Math.round((subtotal * c.discountValue) / 100)
              : Math.min(subtotal, c.discountValue);
          appliedCoupon = c.code;
          await db
            .update(coupons)
            .set({ usedCount: c.usedCount + 1 })
            .where(eq(coupons.id, c.id));
        }
      }

      const totalAmount = Math.max(0, subtotal - discountAmount);
      const isFreeOrInstantCard =
        totalAmount === 0 || paymentMethod === 'card' || paymentMethod === 'truemoney';

      const orderNumber = `KDJ-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
        .randomBytes(3)
        .toString('hex')
        .toUpperCase()}`;

      const createdOrder = await db
        .insert(orders)
        .values({
          userId: req.dbUser?.id || null,
          userUid: req.dbUser?.uid || null,
          orderNumber,
          customerName: name,
          customerEmail: email,
          customerPhone: customerPhone ? String(customerPhone).trim() : null,
          totalAmount,
          discountAmount,
          couponCode: appliedCoupon,
          status: isFreeOrInstantCard ? 'paid' : 'pending',
          paymentMethod: totalAmount === 0 ? 'free' : paymentMethod || 'promptpay',
          paidAt: isFreeOrInstantCard ? new Date() : null,
        })
        .returning();

      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const createdItems = [];
      for (const prod of selectedProducts) {
        const token = crypto.randomBytes(24).toString('hex');
        const insertedItem = await db
          .insert(orderItems)
          .values({
            orderId: createdOrder[0].id,
            productId: prod.id,
            price: prod.price,
            downloadToken: token,
            tokenExpiresAt: expiresAt,
          })
          .returning();
        createdItems.push({
          ...insertedItem[0],
          productTitle: prod.title,
          productSlug: prod.slug,
        });
      }

      let promptpayQr: { payload: string; qrDataUrl: string } | null = null;
      if (totalAmount > 0 && (paymentMethod === 'promptpay' || !paymentMethod)) {
        const ppSettings = await db
          .select()
          .from(paymentsSettings)
          .where(eq(paymentsSettings.provider, 'promptpay'))
          .limit(1);
        const ppConfig = ppSettings[0]?.configJson
          ? JSON.parse(ppSettings[0].configJson)
          : { promptpayId: '0819998888' };
        promptpayQr = await generatePromptPayQrDataUrl(
          ppConfig.promptpayId || '0819998888',
          totalAmount
        );
      }

      res.status(201).json({
        order: createdOrder[0],
        items: createdItems,
        promptpayQr,
      });
    } catch (error) {
      console.error('Order creation failed:', error);
      res.status(500).json({ error: 'ไม่สามารถสร้างคำสั่งซื้อได้ กรุณาลองใหม่อีกครั้ง' });
    }
  });

  // Upload slip and verify/complete payment
  app.post(
    '/api/orders/:orderNumber/upload-slip',
    slipUpload.single('slip'),
    async (req, res) => {
      try {
        const orderNumber = req.params.orderNumber;
        const found = await db
          .select()
          .from(orders)
          .where(eq(orders.orderNumber, orderNumber))
          .limit(1);

        if (found.length === 0) {
          return res.status(404).json({ error: 'ไม่พบคำสั่งซื้อ' });
        }

        const slipFilename = req.file ? req.file.filename : 'slip-verified-qr.jpg';
        const autoApprove = req.body.instantConfirm === 'true';

        const updated = await db
          .update(orders)
          .set({
            slipImage: slipFilename,
            status: autoApprove ? 'paid' : 'pending',
            paidAt: autoApprove ? new Date() : null,
          })
          .where(eq(orders.id, found[0].id))
          .returning();

        const items = await db
          .select({
            id: orderItems.id,
            productId: orderItems.productId,
            price: orderItems.price,
            downloadToken: orderItems.downloadToken,
            tokenExpiresAt: orderItems.tokenExpiresAt,
            productTitle: products.title,
            productSlug: products.slug,
          })
          .from(orderItems)
          .innerJoin(products, eq(orderItems.productId, products.id))
          .where(eq(orderItems.orderId, found[0].id));

        res.json({ order: updated[0], items });
      } catch (error) {
        console.error('Slip upload failed:', error);
        res.status(500).json({ error: 'ไม่สามารถอัปโหลดสลิปได้' });
      }
    }
  );

  // Confirm PromptPay scan payment (simulates instant QR verification for seamless UX)
  app.post('/api/orders/:orderNumber/confirm-payment', async (req, res) => {
    try {
      const orderNumber = req.params.orderNumber;
      const found = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, orderNumber))
        .limit(1);

      if (found.length === 0) {
        return res.status(404).json({ error: 'ไม่พบคำสั่งซื้อ' });
      }

      const updated = await db
        .update(orders)
        .set({
          status: 'paid',
          paidAt: new Date(),
        })
        .where(eq(orders.id, found[0].id))
        .returning();

      const items = await db
        .select({
          id: orderItems.id,
          productId: orderItems.productId,
          price: orderItems.price,
          downloadToken: orderItems.downloadToken,
          tokenExpiresAt: orderItems.tokenExpiresAt,
          productTitle: products.title,
          productSlug: products.slug,
        })
        .from(orderItems)
        .innerJoin(products, eq(orderItems.productId, products.id))
        .where(eq(orderItems.orderId, found[0].id));

      res.json({ order: updated[0], items });
    } catch (error) {
      console.error('Confirm payment failed:', error);
      res.status(500).json({ error: 'ไม่สามารถยืนยันการชำระเงินได้' });
    }
  });

  const maskEmail = (email: string): string => {
    const clean = String(email || '').trim();
    const at = clean.indexOf('@');
    if (at <= 1) return '***';
    const local = clean.slice(0, at);
    const domain = clean.slice(at + 1);
    return `${local[0]}${'*'.repeat(Math.min(4, Math.max(2, local.length - 1)))}@${domain}`;
  };

  const computeDownloadStatus = (
    orderStatus: string,
    tokenExpiresAt: Date | string
  ): { downloadStatus: 'ready' | 'pending_payment' | 'expired' | 'cancelled'; remainingSeconds: number } => {
    if (orderStatus === 'failed' || orderStatus === 'refunded') {
      return { downloadStatus: 'cancelled', remainingSeconds: 0 };
    }
    if (orderStatus !== 'paid') {
      return { downloadStatus: 'pending_payment', remainingSeconds: 0 };
    }
    const expiresMs = new Date(tokenExpiresAt).getTime();
    const diffSec = Math.floor((expiresMs - Date.now()) / 1000);
    if (diffSec <= 0) {
      return { downloadStatus: 'expired', remainingSeconds: 0 };
    }
    return { downloadStatus: 'ready', remainingSeconds: diffSec };
  };

  const fetchOrderItemsWithDownloadStats = async (
    orderId: number,
    orderStatus: string,
    highlightToken?: string
  ) => {
    const rawItems = await db
      .select({
        id: orderItems.id,
        productId: orderItems.productId,
        price: orderItems.price,
        downloadToken: orderItems.downloadToken,
        tokenExpiresAt: orderItems.tokenExpiresAt,
        productTitle: products.title,
        productSlug: products.slug,
        categoryName: categories.name,
        previewImage: products.previewImage,
        fileSize: products.fileSize,
      })
      .from(orderItems)
      .innerJoin(products, eq(orderItems.productId, products.id))
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(eq(orderItems.orderId, orderId));

    const itemIds = rawItems.map((it) => it.id);
    const logs =
      itemIds.length > 0
        ? await db
            .select({
              id: downloadLogs.id,
              orderItemId: downloadLogs.orderItemId,
              downloadedAt: downloadLogs.downloadedAt,
            })
            .from(downloadLogs)
            .where(inArray(downloadLogs.orderItemId, itemIds))
            .orderBy(desc(downloadLogs.downloadedAt))
        : [];

    const statsMap = new Map<number, { count: number; lastAt: string | null }>();
    for (const lg of logs) {
      if (lg.orderItemId == null) continue;
      const existing = statsMap.get(lg.orderItemId);
      const iso = new Date(lg.downloadedAt).toISOString();
      if (!existing) {
        statsMap.set(lg.orderItemId, { count: 1, lastAt: iso });
      } else {
        existing.count += 1;
      }
    }

    const titleByItemId = new Map(rawItems.map((it) => [it.id, it.productTitle]));
    const enrichedItems = rawItems.map((it) => {
      const stat = statsMap.get(it.id) || { count: 0, lastAt: null };
      const { downloadStatus, remainingSeconds } = computeDownloadStatus(
        orderStatus,
        it.tokenExpiresAt
      );
      return {
        ...it,
        tokenExpiresAt: new Date(it.tokenExpiresAt).toISOString(),
        downloadCount: stat.count,
        lastDownloadedAt: stat.lastAt,
        downloadStatus,
        remainingSeconds,
        isCurrentToken: highlightToken ? it.downloadToken === highlightToken : false,
      };
    });

    const recentLogs = logs.slice(0, 20).map((lg) => ({
      id: lg.id,
      orderItemId: lg.orderItemId ?? 0,
      productTitle: titleByItemId.get(lg.orderItemId ?? 0) || 'ไฟล์เทมเพลต',
      downloadedAt: new Date(lg.downloadedAt).toISOString(),
    }));

    return { items: enrichedItems, recentLogs, totalDownloadsInOrder: logs.length };
  };

  // Lookup order by number (for receipt/download tracking page - PII masked)
  app.get('/api/orders/lookup/:orderNumber', async (req, res) => {
    try {
      const orderNum = String(req.params.orderNumber || '').trim();
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(orderNum)) {
        return res.status(400).json({ error: 'รูปแบบเลขที่คำสั่งซื้อไม่ถูกต้อง' });
      }

      const found = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, orderNum))
        .limit(1);

      if (found.length === 0) {
        return res.status(404).json({ error: 'ไม่พบเลขที่คำสั่งซื้อนี้' });
      }

      const ord = found[0];
      const { items } = await fetchOrderItemsWithDownloadStats(ord.id, ord.status);

      res.json({
        order: {
          id: ord.id,
          orderNumber: ord.orderNumber,
          customerName: ord.customerName,
          customerEmail: maskEmail(ord.customerEmail),
          totalAmount: ord.totalAmount,
          discountAmount: ord.discountAmount,
          status: ord.status,
          paymentMethod: ord.paymentMethod,
          paidAt: ord.paidAt,
          createdAt: ord.createdAt,
        },
        items,
      });
    } catch (error) {
      console.error('Order lookup error:', error);
      res.status(500).json({ error: 'ไม่สามารถดึงข้อมูลคำสั่งซื้อได้' });
    }
  });

  // Lookup customer file download status & purchased items by lookupToken
  app.get('/api/downloads/status/:token', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const token = String(req.params.token || '').trim();
      if (!/^[a-zA-Z0-9_-]{8,128}$/.test(token)) {
        return res.status(400).json({ error: 'รูปแบบรหัสติดตามการดาวน์โหลด (lookupToken) ไม่ถูกต้อง' });
      }

      const matched = await db
        .select({
          orderItem: orderItems,
          order: orders,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .where(eq(orderItems.downloadToken, token))
        .limit(1);

      if (matched.length === 0) {
        return res.status(404).json({
          error: 'ไม่พบข้อมูลลิงก์ดาวน์โหลดนี้ กรุณาตรวจสอบรหัส lookupToken หรือเลขที่คำสั่งซื้ออีกครั้ง',
        });
      }

      const { order } = matched[0];
      const { items, recentLogs, totalDownloadsInOrder } = await fetchOrderItemsWithDownloadStats(
        order.id,
        order.status,
        token
      );
      const currentItem = items.find((i) => i.downloadToken === token) || items[0];

      const isAdminUser =
        req.dbUser?.role === 'admin' ||
        req.dbUser?.email?.toLowerCase() === 'pragopkhammool@gmail.com';
      const isOwner = Boolean(
        req.dbUser &&
          (isAdminUser ||
            (order.userUid && order.userUid === req.dbUser.uid) ||
            order.customerEmail.toLowerCase() === req.dbUser.email.toLowerCase())
      );

      res.json({
        lookupToken: token,
        isOwner,
        requiresLoginToDownload: !req.dbUser,
        order: {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          maskedEmail: isOwner ? order.customerEmail : maskEmail(order.customerEmail),
          totalAmount: order.totalAmount,
          discountAmount: order.discountAmount,
          status: order.status,
          paymentMethod: order.paymentMethod,
          paidAt: order.paidAt ? new Date(order.paidAt).toISOString() : null,
          createdAt: new Date(order.createdAt).toISOString(),
        },
        currentItem,
        items,
        totalDownloadsInOrder,
        recentLogs,
      });
    } catch (error) {
      console.error('Download status lookup error:', error);
      res.status(500).json({ error: 'ไม่สามารถตรวจสอบสถานะการดาวน์โหลดได้ในขณะนี้' });
    }
  });

  // Refresh an expired 24-hour download link (authenticated order owner or admin only)
  app.post('/api/downloads/refresh/:token', requireAuth, async (req: AuthRequest, res) => {
    try {
      const token = String(req.params.token || '').trim();
      if (!/^[a-zA-Z0-9_-]{8,128}$/.test(token)) {
        return res.status(400).json({ error: 'รูปแบบรหัสดาวน์โหลดไม่ถูกต้อง' });
      }

      const matched = await db
        .select({
          orderItem: orderItems,
          order: orders,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .where(eq(orderItems.downloadToken, token))
        .limit(1);

      if (matched.length === 0) {
        return res.status(404).json({ error: 'ไม่พบรายการไฟล์ที่ร้องขอ' });
      }

      const { orderItem, order } = matched[0];
      const isAdminUser =
        req.dbUser?.role === 'admin' ||
        req.dbUser?.email?.toLowerCase() === 'pragopkhammool@gmail.com';
      const isOwner = Boolean(
        isAdminUser ||
          (order.userUid && order.userUid === req.dbUser!.uid) ||
          order.customerEmail.toLowerCase() === req.dbUser!.email.toLowerCase()
      );

      if (!isOwner) {
        return res.status(403).json({
          error: 'อนุญาตให้เฉพาะเจ้าของคำสั่งซื้อต่ออายุลิงก์ดาวน์โหลดได้เท่านั้น',
        });
      }

      if (order.status !== 'paid') {
        return res.status(400).json({ error: 'คำสั่งซื้อนี้ยังไม่ได้ชำระเงิน ไม่สามารถต่ออายุลิงก์ได้' });
      }

      const nextExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await db
        .update(orderItems)
        .set({ tokenExpiresAt: nextExpiry })
        .where(eq(orderItems.id, orderItem.id));

      res.json({
        ok: true,
        downloadToken: orderItem.downloadToken,
        tokenExpiresAt: nextExpiry.toISOString(),
        remainingSeconds: 24 * 60 * 60,
      });
    } catch (error) {
      console.error('Refresh download token failed:', error);
      res.status(500).json({ error: 'ไม่สามารถต่ออายุลิงก์ดาวน์โหลดได้ในขณะนี้' });
    }
  });

  // Direct email / name registration & login endpoint
  app.post('/api/auth/email-login', async (req, res) => {
    try {
      const name = String(req.body.name || '').trim();
      const email = String(req.body.email || '').trim().toLowerCase();
      const lineId = String(req.body.lineId || '').trim();

      if (!name || !email || !email.includes('@')) {
        return res.status(400).json({ error: 'กรุณากรอกชื่อและอีเมลให้ถูกต้อง' });
      }

      const uid = `email_${crypto.createHash('md5').update(email).digest('hex')}`;
      const defaultRole = email === 'pragopkhammool@gmail.com' ? 'admin' : 'customer';

      const existing = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      let dbRecord;
      if (existing.length > 0) {
        const updated = await db
          .update(users)
          .set({
            name,
            lineId: lineId || existing[0].lineId,
          })
          .where(eq(users.email, email))
          .returning();
        dbRecord = updated[0];
      } else {
        const inserted = await db
          .insert(users)
          .values({
            uid,
            name,
            email,
            role: defaultRole,
            lineId: lineId || null,
          })
          .returning();
        dbRecord = inserted[0];
      }

      res.json({
        user: dbRecord,
        isAdmin: dbRecord.role === 'admin',
        token: `email_token_${dbRecord.uid}`,
      });
    } catch (error) {
      console.error('Email registration/login failed:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกข้อมูลลงทะเบียนได้' });
    }
  });

  // Authenticated user profile + orders/downloads
  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    res.json({
      user: req.dbUser,
      isAdmin:
        req.dbUser?.role === 'admin' ||
        req.dbUser?.email.toLowerCase() === 'pragopkhammool@gmail.com',
    });
  });

  app.get('/api/orders/my', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userOrders = await db
        .select()
        .from(orders)
        .where(
          or(
            eq(orders.userUid, req.dbUser!.uid),
            eq(orders.customerEmail, req.dbUser!.email)
          )!
        )
        .orderBy(desc(orders.createdAt));

      const results = [];
      for (const ord of userOrders) {
        const { items } = await fetchOrderItemsWithDownloadStats(ord.id, ord.status);
        results.push({ ...ord, items });
      }

      res.json(results);
    } catch (error) {
      console.error('My orders query failed:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดประวัติการสั่งซื้อได้' });
    }
  });

  // Secure Download Endpoint (Login-gated + 24h token + paid order verification)
  app.get('/api/download/:token', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const queryAuthToken = typeof req.query.authToken === 'string' ? req.query.authToken : '';
      const rawIdToken =
        authHeader && authHeader.startsWith('Bearer ')
          ? authHeader.split('Bearer ')[1]
          : queryAuthToken;

      if (!rawIdToken) {
        return res
          .status(401)
          .json({ error: 'กรุณาเข้าสู่ระบบ Gmail / LINE / Facebook ก่อนดาวน์โหลดไฟล์' });
      }

      try {
        await adminAuth.verifyIdToken(rawIdToken);
      } catch {
        return res.status(401).json({ error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง' });
      }

      const token = req.params.token;
      const rows = await db
        .select({
          orderItem: orderItems,
          order: orders,
          product: products,
          categoryName: categories.name,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .innerJoin(products, eq(orderItems.productId, products.id))
        .innerJoin(categories, eq(products.categoryId, categories.id))
        .where(eq(orderItems.downloadToken, token))
        .limit(1);

      if (rows.length === 0) {
        return res.status(404).json({ error: 'ลิงก์ดาวน์โหลดไม่ถูกต้อง หรือไม่มีอยู่ในระบบ' });
      }

      const { orderItem, order, product, categoryName } = rows[0];
      if (order.status !== 'paid') {
        return res.status(403).json({ error: 'คำสั่งซื้อนี้ยังรอการยืนยันชำระเงิน' });
      }
      if (new Date(orderItem.tokenExpiresAt) < new Date()) {
        return res.status(410).json({ error: 'ลิงก์ดาวน์โหลดหมดอายุแล้ว (เกิน 24 ชั่วโมง)' });
      }

      await db.insert(downloadLogs).values({
        orderItemId: orderItem.id,
        productId: product.id,
        ip: req.ip || null,
        userAgent: req.get('user-agent') || null,
      });

      await db
        .update(products)
        .set({ downloadCount: product.downloadCount + 1 })
        .where(eq(products.id, product.id));

      // If admin uploaded a custom Excel file, serve it safely
      if (product.filePath) {
        const safePath = sanitizeFileAccess(PRODUCTS_STORAGE_DIR, product.filePath);
        if (safePath && fs.existsSync(safePath)) {
          return res.download(safePath, `${product.slug}${path.extname(safePath)}`);
        }
      }

      // Otherwise generate a genuine, styled .xlsx workbook dynamically with ExcelJS
      const buffer = await generateProductWorkbookBuffer({
        title: product.title,
        slug: product.slug,
        level: product.level,
        categoryName,
        price: product.price,
      });

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${product.slug}.xlsx"`
      );
      res.send(buffer);
    } catch (error) {
      console.error('Secure download failed:', error);
      res.status(500).json({ error: 'ไม่สามารถดาวน์โหลดไฟล์ได้ในขณะนี้' });
    }
  });

  // Public free Excel export from the interactive Payroll Tax & Labor Law simulator
  app.get('/api/payroll-tax-templates/custom-export', async (req, res) => {
    try {
      const clampNum = (raw: unknown, fallback: number, min: number, max: number) => {
        const parsed = typeof raw === 'string' || typeof raw === 'number' ? Number(raw) : NaN;
        if (!Number.isFinite(parsed)) return fallback;
        return Math.min(max, Math.max(min, parsed));
      };

      const salary = Math.round(clampNum(req.query.salary, 35000, 0, 10_000_000));
      const ot = Math.round(clampNum(req.query.ot, 0, 0, 5_000_000));
      const bonus = Math.round(clampNum(req.query.bonus, 0, 0, 50_000_000));
      const rawCeiling = clampNum(req.query.ssoCeiling, 17500, 15000, 17500);
      const ssoCeiling = rawCeiling <= 15000 ? 15000 : 17500;
      const pvdRate = Number(clampNum(req.query.pvdRate, 0, 0, 15).toFixed(2));
      const otherAllowances = Math.round(clampNum(req.query.otherAllowances, 0, 0, 5_000_000));
      const consentDeductions = Math.round(clampNum(req.query.consentDeductions, 0, 0, 5_000_000));

      const buffer = await generateCustomPayrollTaxWorkbook({
        salary,
        ot,
        bonus,
        ssoCeiling,
        pvdRate,
        otherAllowances,
        consentDeductions,
      });

      const safeFilename = `Payroll_Tax_Report_${salary}.xlsx`;
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch (error) {
      console.error('Payroll tax custom export failed:', error);
      res.status(500).json({ error: 'ไม่สามารถสร้างไฟล์รายงานคำนวณภาษีได้ในขณะนี้' });
    }
  });

  // Public free Excel export for Expat / Foreign Payee Full-Net Gross-Up simulator
  app.get('/api/payroll-tax-templates/expat-export', async (req, res) => {
    try {
      const clampNum = (raw: unknown, fallback: number, min: number, max: number) => {
        const parsed = typeof raw === 'string' || typeof raw === 'number' ? Number(raw) : NaN;
        if (!Number.isFinite(parsed)) return fallback;
        return Math.min(max, Math.max(min, parsed));
      };

      const scenario = req.query.scenario === 'foreign-service' ? 'foreign-service' : 'expat-salary';
      const rawCurrency = String(req.query.currency || 'THB').toUpperCase();
      const currency = ['THB', 'USD', 'EUR', 'JPY', 'SGD', 'GBP'].includes(rawCurrency)
        ? rawCurrency
        : 'THB';
      const fxRate = Number(clampNum(req.query.fxRate, 1, 0.0001, 500).toFixed(4));
      const netSalaryThb = Math.round(clampNum(req.query.netSalary, 100000, 0, 50_000_000));
      const netBenefitThb = Math.round(clampNum(req.query.netBenefit, 0, 0, 20_000_000));
      const netBonusThb = Math.round(clampNum(req.query.netBonus, 0, 0, 100_000_000));
      const rawMethod = String(req.query.expatMethod || 'forever');
      const expatMethod =
        rawMethod === 'once' || rawMethod === 'flat17' ? rawMethod : 'forever';
      const isTaxResident = req.query.isTaxResident !== '0';
      const companyPaysSso = req.query.companyPaysSso === '1';
      const monthlySsoThb = Math.round(clampNum(req.query.monthlySso, 875, 0, 2000));
      const annualAllowancesWithoutSsoThb = Math.round(
        clampNum(req.query.annualAllowances, 60000, 0, 5_000_000)
      );
      const serviceNetThb = Math.round(clampNum(req.query.serviceNet, 100000, 0, 500_000_000));
      const flatRatePct = Number(clampNum(req.query.flatRate, 15, 0, 35).toFixed(2));
      const flatMode = req.query.flatMode === 'once' ? 'once' : 'forever';
      const includePp36Vat = req.query.includePp36 !== '0';

      const buffer = await generateExpatGrossUpWorkbook({
        scenario,
        currency,
        fxRate,
        netSalaryThb,
        netBenefitThb,
        netBonusThb,
        expatMethod,
        isTaxResident,
        companyPaysSso,
        monthlySsoThb,
        annualAllowancesWithoutSsoThb,
        serviceNetThb,
        flatRatePct,
        flatMode,
        includePp36Vat,
      });

      const safeFilename =
        scenario === 'expat-salary'
          ? `Expat_GrossUp_Salary_${netSalaryThb}THB.xlsx`
          : `Foreign_WHT_GrossUp_${Math.round(flatRatePct)}pct_${serviceNetThb}THB.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch (error) {
      console.error('Expat gross-up export failed:', error);
      res.status(500).json({ error: 'ไม่สามารถสร้างไฟล์รายงานภาษีชาวต่างชาติได้ในขณะนี้' });
    }
  });

  // Public free download for the 9 Payroll Tax & Labor Law sample Excel (.xlsx) templates
  app.get('/api/payroll-tax-templates/:slug/download', async (req, res) => {
    try {
      const slug = String(req.params.slug || '').trim();
      if (!/^[a-z0-9-]+$/.test(slug) || slug.length > 80) {
        return res.status(400).json({ error: 'รหัสเทมเพลตไม่ถูกต้อง' });
      }

      const generated = await generatePayrollTaxTemplateBuffer(slug);
      if (!generated) {
        return res.status(404).json({ error: 'ไม่พบไฟล์ตัวอย่างภาษีเงินเดือนที่ร้องขอ' });
      }

      const safeFilename = generated.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(generated.buffer);
    } catch (error) {
      console.error('Payroll tax template download failed:', error);
      res.status(500).json({ error: 'ไม่สามารถดาวน์โหลดไฟล์ตัวอย่างได้ในขณะนี้' });
    }
  });

  // Public export for multi-employee Thai & Foreigner Withholding Tax summary table (.xlsx)
  app.post('/api/payroll-tax-templates/wht-summary-export', async (req, res) => {
    try {
      const periodLabel = String(req.body?.periodLabel || 'รายเดือน').slice(0, 40);
      const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      if (rawRows.length === 0 || rawRows.length > 100) {
        return res.status(400).json({ error: 'กรุณาส่งรายการคำนวณระหว่าง 1 ถึง 100 รายการ' });
      }

      const rows: WhtSummaryExportRow[] = rawRows.map((r: Record<string, unknown>) => ({
        name: String(r?.name || 'ไม่ระบุชื่อ').slice(0, 120),
        typeLabel: String(r?.typeLabel || '').slice(0, 80),
        formType: String(r?.formType || 'ภ.ง.ด.1').slice(0, 20),
        taxBearingLabel: String(r?.taxBearingLabel || '').slice(0, 40),
        grossAmount: Number.isFinite(Number(r?.grossAmount)) ? Number(r.grossAmount) : 0,
        ssoAmount: Number.isFinite(Number(r?.ssoAmount)) ? Number(r.ssoAmount) : 0,
        pvdAmount: Number.isFinite(Number(r?.pvdAmount)) ? Number(r.pvdAmount) : 0,
        ewfAmount: Number.isFinite(Number(r?.ewfAmount)) ? Number(r.ewfAmount) : 0,
        whtAmount: Number.isFinite(Number(r?.whtAmount)) ? Number(r.whtAmount) : 0,
        effectiveRatePct: Number.isFinite(Number(r?.effectiveRatePct)) ? Number(r.effectiveRatePct) : 0,
        netPayAmount: Number.isFinite(Number(r?.netPayAmount)) ? Number(r.netPayAmount) : 0,
        employerSsoAmount: Number.isFinite(Number(r?.employerSsoAmount)) ? Number(r.employerSsoAmount) : 0,
        pp36VatAmount: Number.isFinite(Number(r?.pp36VatAmount)) ? Number(r.pp36VatAmount) : 0,
        totalCompanyCost: Number.isFinite(Number(r?.totalCompanyCost)) ? Number(r.totalCompanyCost) : 0,
      }));

      const buffer = await generateWhtSummaryWorkbook({ periodLabel, rows });
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="WHT_Summary_Thai_Foreign_${rows.length}rows.xlsx"`
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch (error) {
      console.error('WHT summary export failed:', error);
      res.status(500).json({ error: 'ไม่สามารถสร้างไฟล์ตารางสรุปภาษีได้ในขณะนี้' });
    }
  });

  // Public free download for article-attached Excel (.xlsx) workbooks (e.g. EWF 2570 HR kits)
  app.get('/api/article-files/:slug/download', async (req, res) => {
    try {
      const slug = String(req.params.slug || '').trim();
      if (!/^[a-z0-9-]+$/.test(slug) || slug.length > 80) {
        return res.status(400).json({ error: 'รหัสไฟล์เอกสารไม่ถูกต้อง' });
      }

      const generated = await generateArticleFileBuffer(slug);
      if (!generated) {
        return res.status(404).json({ error: 'ไม่พบไฟล์เอกสารที่ร้องขอ' });
      }

      const safeFilename = generated.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(generated.buffer);
    } catch (error) {
      console.error('Article file download failed:', error);
      res.status(500).json({ error: 'ไม่สามารถดาวน์โหลดไฟล์เอกสารได้ในขณะนี้' });
    }
  });

  // Free Excel (.xlsx) & Word (.docx) Library Template download (121 genuine OOXML files)
  app.get('/api/library-templates/:id/download', async (req, res) => {
    try {
      const rawId = String(req.params.id || '').trim().toLowerCase();
      if (!/^[a-z0-9-]{2,40}$/.test(rawId)) {
        return res.status(400).json({ error: 'รหัสเทมเพลตไม่ถูกต้อง' });
      }

      const generated = await generateLibraryTemplateBuffer(rawId);
      if (!generated) {
        return res.status(404).json({ error: 'ไม่พบเทมเพลตที่ร้องขอ' });
      }

      const safeFilename = generated.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      const buf = Buffer.from(generated.buffer);
      res.setHeader('Content-Type', generated.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('Content-Length', String(buf.length));
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buf);
    } catch (error) {
      console.error('Library template download failed:', error);
      res.status(500).json({ error: 'ไม่สามารถสร้างไฟล์เทมเพลตได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง' });
    }
  });

  // Free direct instant download (requires login first, creates a paid 0-baht order item token on the fly)
  app.post('/api/products/:slug/free-download', requireAuth, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      const found = await db
        .select()
        .from(products)
        .where(eq(products.slug, req.params.slug))
        .limit(1);

      if (found.length === 0) {
        return res.status(404).json({ error: 'ไม่พบสินค้า' });
      }
      if (found[0].price > 0) {
        return res.status(400).json({ error: 'สินค้ารายการนี้มีค่าบริการ กรุณาชำระเงินผ่านตะกร้า' });
      }

      const token = crypto.randomBytes(24).toString('hex');
      const orderNumber = `FREE-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const ord = await db
        .insert(orders)
        .values({
          userId: req.dbUser?.id || null,
          userUid: req.dbUser?.uid || null,
          orderNumber,
          customerName: req.dbUser?.name || 'สมาชิก กดแล้วจบ',
          customerEmail: req.dbUser?.email || 'member@kodraewjob.th',
          totalAmount: 0,
          discountAmount: 0,
          status: 'paid',
          paymentMethod: 'free',
          paidAt: new Date(),
        })
        .returning();

      await db.insert(orderItems).values({
        orderId: ord[0].id,
        productId: found[0].id,
        price: 0,
        downloadToken: token,
        tokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      res.json({ downloadToken: token, downloadUrl: `/api/download/${token}` });
    } catch (error) {
      console.error('Free download token error:', error);
      res.status(500).json({ error: 'ไม่สามารถสร้างลิงก์ดาวน์โหลดได้' });
    }
  });

  // AI Solver (/solve)
  app.post('/api/ai/solve', async (req, res) => {
    try {
      const domain = String(req.body.domain || 'electrical') as SolverDomain;
      const question = String(req.body.question || '').trim();
      if (!question || question.length < 4) {
        return res.status(400).json({ error: 'กรุณาพิมพ์โจทย์หรือข้อมูลที่ต้องการให้ AI คำนวณ' });
      }

      const validDomains: SolverDomain[] = ['electrical', 'physics', 'math', 'structural', 'bom'];
      const chosenDomain = validDomains.includes(domain) ? domain : 'electrical';

      const result = await solveTechnicalProblem({
        domain: chosenDomain,
        question,
      });

      res.json(result);
    } catch (error: any) {
      console.error('AI solve error:', error);
      res.status(500).json({
        error: error?.message || 'ระบบ AI Solver ขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // AI Marketplace Assistant Chatbot
  app.post('/api/ai/chat', async (req, res) => {
    try {
      await ensureSeeded();
      const message = String(req.body.message || '').trim();
      if (!message) {
        return res.status(400).json({ error: 'กรุณาพิมพ์ข้อความ' });
      }

      const topProducts = await db
        .select({
          title: products.title,
          price: products.price,
          level: products.level,
          slug: products.slug,
        })
        .from(products)
        .limit(25);

      const summary = topProducts
        .map((p) => `- ${p.title} (${p.price === 0 ? 'ฟรี' : `${p.price} บาท`}, /templates/${p.slug})`)
        .join('\n');

      const reply = await chatMarketplaceAssistant({
        message,
        catalogSummary: summary,
      });

      res.json({ reply });
    } catch (error: any) {
      console.error('AI chat error:', error);
      res.status(500).json({
        error: 'ขออภัยครับ ระบบผู้ช่วย AI กำลังประมวลผลหนัก กรุณาลองใหม่หรือทัก LINE @556fsrdw',
      });
    }
  });

  // Contact & Newsletter
  app.post('/api/contact', async (req, res) => {
    try {
      const name = String(req.body.name || '').trim();
      const email = String(req.body.email || '').trim();
      const subject = String(req.body.subject || '').trim();
      const message = String(req.body.message || '').trim();

      if (!name || !email || !subject || !message) {
        return res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบทุกช่อง' });
      }

      const saved = await db
        .insert(contacts)
        .values({ name, email, subject, message })
        .returning();
      res.status(201).json(saved[0]);
    } catch (error) {
      console.error('Contact save error:', error);
      res.status(500).json({ error: 'ไม่สามารถส่งข้อความได้' });
    }
  });

  app.post('/api/newsletter', async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'กรุณากรอกอีเมลที่ถูกต้อง' });
      }
      await db
        .insert(newsletterSubscribers)
        .values({ email })
        .onConflictDoNothing({ target: newsletterSubscribers.email });
      res.json({ ok: true, message: 'สมัครรับเทมเพลตฟรีและข่าวสารเรียบร้อยแล้ว' });
    } catch (error) {
      console.error('Newsletter subscribe error:', error);
      res.status(500).json({ error: 'ไม่สามารถสมัครรับข่าวสารได้' });
    }
  });

  // ================= ADMIN PASSCODE AUTH =================
  app.get('/api/admin/auth/status', async (_req, res) => {
    try {
      const envPass = process.env.ADMIN_PASSCODE?.trim();
      if (envPass) {
        return res.json({ mode: 'env', needsSetup: false });
      }
      const rows = await db
        .select()
        .from(siteSettings)
        .where(eq(siteSettings.key, 'admin_passcode_hash'))
        .limit(1);
      if (rows.length === 0) {
        return res.json({ mode: 'claim', needsSetup: true });
      }
      return res.json({ mode: 'stored', needsSetup: false });
    } catch (error) {
      console.error('Admin auth status failed:', error);
      res.status(500).json({ error: 'ไม่สามารถตรวจสอบสถานะผู้ดูแลได้' });
    }
  });

  app.post('/api/admin/auth/claim', async (req, res) => {
    try {
      const envPass = process.env.ADMIN_PASSCODE?.trim();
      if (envPass) {
        return res.status(409).json({
          error: 'ระบบตั้งรหัสผ่านผ่านตัวแปรสภาพแวดล้อมไว้แล้ว กรุณาเข้าสู่ระบบตามปกติ',
        });
      }
      const passcode = String(req.body?.passcode || '').trim();
      if (passcode.length < 6 || passcode.length > 64) {
        return res.status(400).json({ error: 'รหัสแอดมินต้องมีความยาว 6-64 ตัวอักษร' });
      }

      const hashed = hashPasscodeScrypt(passcode);
      const inserted = await db
        .insert(siteSettings)
        .values({
          key: 'admin_passcode_hash',
          valueJson: JSON.stringify({ hash: hashed }),
        })
        .onConflictDoNothing({ target: siteSettings.key })
        .returning();

      if (inserted.length === 0) {
        return res.status(409).json({ error: 'รหัสแอดมินถูกตั้งค่าแล้ว กรุณาล็อกอินด้วยรหัสที่ตั้งไว้' });
      }

      const session = signAdminSessionToken();
      return res.status(201).json({ adminToken: session.token, expiresInMs: session.expiresInMs });
    } catch (error) {
      console.error('Admin passcode claim failed:', error);
      res.status(500).json({ error: 'ไม่สามารถตั้งรหัสผ่านแอดมินได้' });
    }
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    try {
      const ipKey = req.ip || 'unknown';
      const now = Date.now();
      const attempt = adminLoginAttempts.get(ipKey);
      if (attempt && attempt.resetAt > now && attempt.count >= 15) {
        return res
          .status(429)
          .json({ error: 'ลองผิดเกินจำนวนที่กำหนด กรุณารอ 10 นาทีแล้วลองใหม่' });
      }

      const passcode = String(req.body?.passcode || '').trim();
      if (!passcode) {
        return res.status(400).json({ error: 'กรุณากรอกรหัสเข้าสู่ระบบแอดมิน' });
      }

      const envPass = process.env.ADMIN_PASSCODE?.trim();
      let isValid = false;
      if (envPass) {
        isValid = verifyEnvPasscode(passcode, envPass);
      } else {
        const rows = await db
          .select()
          .from(siteSettings)
          .where(eq(siteSettings.key, 'admin_passcode_hash'))
          .limit(1);
        if (rows.length === 0) {
          return res.status(409).json({
            error: 'ยังไม่ได้ตั้งค่ารหัสผ่านแอดมินเริ่มต้น กรุณาตั้งรหัสครั้งแรกก่อน',
            needsSetup: true,
          });
        }
        try {
          const parsed = JSON.parse(rows[0].valueJson);
          if (typeof parsed?.hash === 'string') {
            isValid = verifyPasscodeScrypt(passcode, parsed.hash);
          }
        } catch {
          isValid = false;
        }
      }

      if (!isValid) {
        const nextCount = attempt && attempt.resetAt > now ? attempt.count + 1 : 1;
        adminLoginAttempts.set(ipKey, { count: nextCount, resetAt: now + 10 * 60 * 1000 });
        return res.status(401).json({ error: 'รหัสแอดมินไม่ถูกต้อง' });
      }

      adminLoginAttempts.delete(ipKey);
      const session = signAdminSessionToken();
      return res.json({ adminToken: session.token, expiresInMs: session.expiresInMs });
    } catch (error) {
      console.error('Admin passcode login failed:', error);
      res.status(500).json({ error: 'ไม่สามารถเข้าสู่ระบบแอดมินได้' });
    }
  });

  app.post('/api/admin/auth/change-passcode', requireAdminSession, async (req, res) => {
    try {
      const envPass = process.env.ADMIN_PASSCODE?.trim();
      if (envPass) {
        return res.status(400).json({
          error: 'รหัสแอดมินถูกกำหนดผ่านค่า Secrets ของเซิร์ฟเวอร์ (ADMIN_PASSCODE) อยู่แล้ว',
        });
      }
      const newPasscode = String(req.body?.newPasscode || '').trim();
      if (newPasscode.length < 6 || newPasscode.length > 64) {
        return res.status(400).json({ error: 'รหัสใหม่ต้องมีความยาว 6-64 ตัวอักษร' });
      }
      const hashed = hashPasscodeScrypt(newPasscode);
      await db
        .insert(siteSettings)
        .values({
          key: 'admin_passcode_hash',
          valueJson: JSON.stringify({ hash: hashed }),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: { valueJson: JSON.stringify({ hash: hashed }), updatedAt: new Date() },
        });
      res.json({ ok: true, message: 'อัปเดตรหัสผ่านแอดมินเรียบร้อยแล้ว' });
    } catch (error) {
      console.error('Change admin passcode error:', error);
      res.status(500).json({ error: 'ไม่สามารถเปลี่ยนรหัสแอดมินได้' });
    }
  });

  // ================= ADMIN ROUTES =================
  app.get('/api/admin/stats', requireAdminSession, async (_req, res) => {
    try {
      await ensureSeeded();
      const [allOrders, allProducts, allUsers, allLogs, allClicks] = await Promise.all([
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select().from(products),
        db.select().from(users),
        db.select().from(downloadLogs),
        db.select().from(linkClicks).orderBy(desc(linkClicks.createdAt)),
      ]);

      const paidOrders = allOrders.filter((o) => o.status === 'paid');
      const pendingOrders = allOrders.filter((o) => o.status === 'pending');
      const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
      const pendingRevenue = pendingOrders.reduce((sum, o) => sum + o.totalAmount, 0);
      const totalDownloads = allLogs.length;

      // Payment method breakdown (paid orders)
      const methodMap = new Map<string, { method: string; amount: number; count: number }>();
      for (const ord of paidOrders) {
        const key = ord.paymentMethod || 'promptpay';
        const cur = methodMap.get(key) || { method: key, amount: 0, count: 0 };
        cur.amount += ord.totalAmount;
        cur.count += 1;
        methodMap.set(key, cur);
      }

      // Link clicks breakdown
      const clickMap = new Map<
        string,
        { linkKey: string; label: string; targetUrl: string; clicks: number; lastClickedAt: Date }
      >();
      for (const c of allClicks) {
        if (c.linkKey.startsWith('like:')) continue;
        const cur = clickMap.get(c.linkKey);
        if (!cur) {
          clickMap.set(c.linkKey, {
            linkKey: c.linkKey,
            label: c.label,
            targetUrl: c.targetUrl,
            clicks: 1,
            lastClickedAt: c.createdAt,
          });
        } else {
          cur.clicks += 1;
          if (new Date(c.createdAt) > new Date(cur.lastClickedAt)) {
            cur.lastClickedAt = c.createdAt;
          }
        }
      }
      const linkClicksBreakdown = Array.from(clickMap.values()).sort((a, b) => b.clicks - a.clicks);

      // Build 7-day sales chart
      const days: Array<{ label: string; revenue: number; orders: number }> = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const dayKey = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
        const dayOrders = paidOrders.filter(
          (o) => new Date(o.createdAt).toISOString().slice(0, 10) === dayKey
        );
        days.push({
          label,
          revenue: dayOrders.reduce((s, o) => s + o.totalAmount, 0),
          orders: dayOrders.length,
        });
      }

      const topProducts = [...allProducts]
        .sort((a, b) => b.downloadCount - a.downloadCount)
        .slice(0, 5);

      res.json({
        totalRevenue,
        pendingRevenue,
        totalOrders: allOrders.length,
        paidOrdersCount: paidOrders.length,
        pendingOrdersCount: pendingOrders.length,
        paymentMethodBreakdown: Array.from(methodMap.values()),
        totalDownloads,
        realDownloadLogsCount: allLogs.length,
        totalLinkClicks: allClicks.length,
        linkClicksBreakdown,
        recentLinkClicks: allClicks.slice(0, 20),
        totalCustomers: Math.max(140, allUsers.length + 140),
        registeredUsersCount: allUsers.length,
        totalProducts: allProducts.length,
        salesChart: days,
        topProducts,
      });
    } catch (error) {
      console.error('Admin stats failed:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดสถิติแอดมินได้' });
    }
  });

  app.get('/api/admin/orders', requireAdminSession, async (_req, res) => {
    try {
      const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
      res.json(allOrders);
    } catch (error) {
      console.error('Admin orders failed:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดคำสั่งซื้อได้' });
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAdminSession, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const status = String(req.body.status || '');
      if (!['pending', 'paid', 'failed', 'refunded'].includes(status)) {
        return res.status(400).json({ error: 'สถานะไม่ถูกต้อง' });
      }
      const updated = await db
        .update(orders)
        .set({
          status,
          paidAt: status === 'paid' ? new Date() : null,
        })
        .where(eq(orders.id, id))
        .returning();
      res.json(updated[0]);
    } catch (error) {
      console.error('Admin update order status failed:', error);
      res.status(500).json({ error: 'ไม่สามารถอัปเดตสถานะได้' });
    }
  });

  app.get('/api/admin/customers', requireAdminSession, async (_req, res) => {
    try {
      const list = await db.select().from(users).orderBy(desc(users.createdAt));
      res.json(list);
    } catch (error) {
      console.error('Admin customers failed:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดรายชื่อลูกค้าได้' });
    }
  });

  app.post(
    '/api/admin/products',
    requireAdminSession,
    excelUpload.single('file'),
    async (req, res) => {
      try {
        const title = String(req.body.title || '').trim();
        const description = String(req.body.description || '').trim();
        const price = Math.max(0, Number(req.body.price || 0));
        const level = String(req.body.level || (price === 0 ? 'free' : price <= 99 ? 'standard' : 'advanced'));
        const categoryId = Number(req.body.categoryId || 1);
        const featuresRaw = String(req.body.features || '');
        const features = featuresRaw
          ? featuresRaw.split('\n').map((s) => s.trim()).filter(Boolean)
          : ['พร้อมสูตรคำนวณอัตโนมัติ', 'รองรับ Excel และ Google Sheets'];

        if (!title || !description) {
          return res.status(400).json({ error: 'กรุณากรอกชื่อสินค้าและคำอธิบาย' });
        }

        const slug = `${title
          .toLowerCase()
          .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, '-')
          .replace(/(^-|-$)/g, '')}-${Date.now().toString(36)}`;

        const fileSize = req.file
          ? `${(req.file.size / (1024 * 1024)).toFixed(2)} MB`
          : '2.5 MB';

        const created = await db
          .insert(products)
          .values({
            categoryId,
            title,
            slug,
            description,
            price,
            level,
            filePath: req.file ? req.file.filename : null,
            fileSize,
            previewImage:
              String(req.body.previewImage || '') ||
              '/src/assets/images/template_accounting_pos_1795676831169.jpg',
            isFeatured: req.body.isFeatured === 'true' || req.body.isFeatured === true,
            isBestseller: req.body.isBestseller === 'true' || req.body.isBestseller === true,
            featuresJson: JSON.stringify(features),
          })
          .returning();

        res.status(201).json(created[0]);
      } catch (error) {
        console.error('Admin create product failed:', error);
        res.status(500).json({ error: 'ไม่สามารถเพิ่มสินค้าได้' });
      }
    }
  );

  app.put('/api/admin/products/:id', requireAdminSession, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { title, description, price, level, categoryId, isFeatured, isBestseller, status } = req.body;
      const updated = await db
        .update(products)
        .set({
          title,
          description,
          price: Number(price),
          level,
          categoryId: Number(categoryId),
          isFeatured: Boolean(isFeatured),
          isBestseller: Boolean(isBestseller),
          status: status || 'active',
        })
        .where(eq(products.id, id))
        .returning();
      res.json(updated[0]);
    } catch (error) {
      console.error('Admin update product failed:', error);
      res.status(500).json({ error: 'ไม่สามารถแก้ไขสินค้าได้' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdminSession, async (req, res) => {
    try {
      const id = Number(req.params.id);
      await db.update(products).set({ status: 'archived' }).where(eq(products.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Admin delete product failed:', error);
      res.status(500).json({ error: 'ไม่สามารถลบสินค้าได้' });
    }
  });

  app.put('/api/admin/theme', requireAdminSession, async (req, res) => {
    try {
      const nextTheme = {
        presetId: String(req.body?.presetId || 'custom').slice(0, 60),
        name: String(req.body?.name || 'ธีมปรับแต่งเอง').slice(0, 120),
        primaryColor: sanitizeHexColor(req.body?.primaryColor, DEFAULT_THEME_CONFIG.primaryColor),
        primaryHover: sanitizeHexColor(req.body?.primaryHover, DEFAULT_THEME_CONFIG.primaryHover),
        bgLight: sanitizeHexColor(req.body?.bgLight, DEFAULT_THEME_CONFIG.bgLight),
        surfaceLight: sanitizeHexColor(req.body?.surfaceLight, DEFAULT_THEME_CONFIG.surfaceLight),
        darkAccent: sanitizeHexColor(req.body?.darkAccent, DEFAULT_THEME_CONFIG.darkAccent),
      };

      await db
        .insert(siteSettings)
        .values({
          key: 'theme_config',
          valueJson: JSON.stringify(nextTheme),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: { valueJson: JSON.stringify(nextTheme), updatedAt: new Date() },
        });

      res.json(nextTheme);
    } catch (error) {
      console.error('Admin update theme failed:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกสีเทมเพลตได้' });
    }
  });

  app.get('/api/admin/qrs', requireAdminSession, async (_req, res) => {
    try {
      await ensureSeeded();
      const rows = await db.select().from(qrCodes).orderBy(qrCodes.id);
      res.json(rows);
    } catch (error) {
      console.error('Admin get QRs failed:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดรายการ QR Code ได้' });
    }
  });

  app.post('/api/admin/qrs', requireAdminSession, (req, res) => {
    qrUpload.single('qrImage')(req, res, async (err: any) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'อัปโหลดรูปภาพ QR ไม่สำเร็จ' });
      }
      try {
        await ensureSeeded();
        const rawCode = String(req.body?.code || '').trim().toLowerCase();
        const code =
          rawCode.replace(/[^a-z0-9_-]/g, '') || `qr-${Date.now().toString(36)}`;
        const title = String(req.body?.title || '').trim();
        const description = String(req.body?.description || '').trim();
        const isActive = req.body?.isActive !== 'false' && req.body?.isActive !== false;

        if (!title) {
          return res.status(400).json({ error: 'กรุณาระบุชื่อ QR Code' });
        }

        const existing = await db
          .select()
          .from(qrCodes)
          .where(eq(qrCodes.code, code))
          .limit(1);

        const imageUrl = req.file
          ? `/uploads/qr/${req.file.filename}`
          : String(req.body?.imageUrl || existing[0]?.imageUrl || '').trim();

        if (!imageUrl) {
          return res.status(400).json({ error: 'กรุณาอัปโหลดไฟล์รูปภาพ QR Code' });
        }

        const saved = await db
          .insert(qrCodes)
          .values({
            code,
            title,
            description,
            imageUrl,
            isActive,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: qrCodes.code,
            set: {
              title,
              description,
              imageUrl,
              isActive,
              updatedAt: new Date(),
            },
          })
          .returning();

        if (code === 'promptpay') {
          const ppRow = await db
            .select()
            .from(paymentsSettings)
            .where(eq(paymentsSettings.provider, 'promptpay'))
            .limit(1);
          const currentCfg = ppRow[0]?.configJson
            ? JSON.parse(ppRow[0].configJson)
            : {
                promptpayId: '0819998888',
                accountName: 'กดแล้วจบ (Kodraewjob Digital Marketplace)',
              };
          await db
            .insert(paymentsSettings)
            .values({
              provider: 'promptpay',
              configJson: JSON.stringify({ ...currentCfg, qrImageUrl: imageUrl }),
              isActive: true,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: paymentsSettings.provider,
              set: {
                configJson: JSON.stringify({ ...currentCfg, qrImageUrl: imageUrl }),
                updatedAt: new Date(),
              },
            });
        }

        res.json(saved[0]);
      } catch (error) {
        console.error('Admin save QR failed:', error);
        res.status(500).json({ error: 'ไม่สามารถบันทึก QR Code ได้' });
      }
    });
  });

  app.delete('/api/admin/qrs/:id', requireAdminSession, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const found = await db.select().from(qrCodes).where(eq(qrCodes.id, id)).limit(1);
      if (found.length === 0) {
        return res.status(404).json({ error: 'ไม่พบรายการ QR Code' });
      }
      if (found[0].code === 'promptpay' || found[0].code === 'line') {
        return res.status(400).json({
          error: 'ไม่สามารถลบ QR หลักของระบบ (PromptPay/LINE) ได้ กรุณาอัปโหลดรูปใหม่ทับแทน',
        });
      }
      await db.delete(qrCodes).where(eq(qrCodes.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Admin delete QR failed:', error);
      res.status(500).json({ error: 'ไม่สามารถลบ QR Code ได้' });
    }
  });

  app.put('/api/admin/categories/:id', requireAdminSession, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const name = String(req.body?.name || '').trim();
      const icon = String(req.body?.icon || '').trim();
      const description = String(req.body?.description || '').trim();

      if (!name || !description) {
        return res.status(400).json({ error: 'กรุณากรอกชื่อและคำอธิบายหมวดหมู่' });
      }

      const updated = await db
        .update(categories)
        .set({
          name,
          icon: icon || 'FileSpreadsheet',
          description,
        })
        .where(eq(categories.id, id))
        .returning();

      if (updated.length === 0) {
        return res.status(404).json({ error: 'ไม่พบหมวดหมู่ที่ต้องการแก้ไข' });
      }
      res.json(updated[0]);
    } catch (error) {
      console.error('Admin update category failed:', error);
      res.status(500).json({ error: 'ไม่สามารถแก้ไขหมวดหมู่ได้' });
    }
  });

  app.post('/api/admin/categories', requireAdminSession, async (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const rawSlug = String(req.body?.slug || '').trim().toLowerCase();
      const icon = String(req.body?.icon || 'FileSpreadsheet').trim();
      const description = String(req.body?.description || '').trim();

      if (!name || !description) {
        return res.status(400).json({ error: 'กรุณากรอกชื่อและคำอธิบายหมวดหมู่' });
      }
      const slug =
        rawSlug.replace(/[^a-z0-9-]/g, '-') || `cat-${Date.now().toString(36)}`;

      const created = await db
        .insert(categories)
        .values({ name, slug, icon, description })
        .returning();
      res.status(201).json(created[0]);
    } catch (error) {
      console.error('Admin create category failed:', error);
      res.status(500).json({ error: 'ไม่สามารถเพิ่มหมวดหมู่ได้ (Slug อาจซ้ำ)' });
    }
  });

  app.get('/api/admin/payments', requireAdminSession, async (_req, res) => {
    try {
      await ensureSeeded();
      const rows = await db.select().from(paymentsSettings).orderBy(paymentsSettings.id);
      res.json(rows);
    } catch (error) {
      console.error('Admin payments failed:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดการตั้งค่าชำระเงินได้' });
    }
  });

  app.put('/api/admin/payments', requireAdminSession, async (req, res) => {
    try {
      const { provider, configJson, isActive } = req.body;
      const updated = await db
        .insert(paymentsSettings)
        .values({
          provider,
          configJson: typeof configJson === 'string' ? configJson : JSON.stringify(configJson),
          isActive: Boolean(isActive),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: paymentsSettings.provider,
          set: {
            configJson: typeof configJson === 'string' ? configJson : JSON.stringify(configJson),
            isActive: Boolean(isActive),
            updatedAt: new Date(),
          },
        })
        .returning();
      res.json(updated[0]);
    } catch (error) {
      console.error('Admin update payments failed:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกการตั้งค่าชำระเงินได้' });
    }
  });

  app.post('/api/admin/ai/generate', requireAdminSession, async (req, res) => {
    try {
      const { title, category, level, productId } = req.body;
      const generated = await generateProductDescriptionAI({
        title: String(title || 'Excel Template'),
        category: String(category || 'Excel'),
        level: String(level || 'advanced'),
      });

      await db.insert(aiGenerations).values({
        productId: productId ? Number(productId) : null,
        type: 'description',
        prompt: `${title} (${category})`,
        resultUrl: JSON.stringify(generated),
        status: 'completed',
      });

      res.json(generated);
    } catch (error) {
      console.error('Admin AI generate failed:', error);
      res.status(500).json({ error: 'ไม่สามารถสร้างคอนเทนต์ AI ได้ในขณะนี้' });
    }
  });

  app.get('/api/admin/reports/export', requireAdminSession, async (_req, res) => {
    try {
      const list = await db.select().from(orders).orderBy(desc(orders.createdAt));
      const buffer = await generateAdminSalesReportBuffer(list);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="kodraewjob-sales-report.xlsx"');
      res.send(buffer);
    } catch (error) {
      console.error('Export report failed:', error);
      res.status(500).json({ error: 'ไม่สามารถส่งออกรายงานได้' });
    }
  });

  // SEO endpoints
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: /sitemap.xml\n');
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      await ensureSeeded();
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const allProds = await db.select({ slug: products.slug }).from(products);
      const urls = [
        '/',
        '/templates',
        '/forum',
        '/solutions',
        '/pricing',
        '/about',
        '/blog',
        '/contact',
        '/solve',
        ...allProds.map((p) => `/templates/${p.slug}`),
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url><loc>${baseUrl}${u}</loc></url>`)
        .join('\n')}\n</urlset>`;
      res.type('application/xml').send(xml);
    } catch {
      res.status(500).send('');
    }
  });

  // Vite dev middleware vs static production serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kodraewjob (กดแล้วจบ) Digital Marketplace running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
