import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase } from './src/server/db.ts';
import {
  ALLOWED_ROLES,
  AuthRequest,
  hashPassword,
  optionalAuth,
  rateLimit,
  requireAdmin,
  requireAuth,
  sanitizeSafeUrl,
  signToken,
  verifyPassword,
} from './src/server/auth.ts';
import {
  AiMode,
  generateSpeechWav,
  runKbisnesAI,
  transcribeAudioBase64,
} from './src/server/ai.ts';

dotenv.config();
initDatabase();

const app = express();
app.use(express.json({ limit: '6mb' }));

function getSettingNumber(key: string, fallback: number): number {
  const row = db
    .prepare('SELECT value FROM platform_settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  const parsed = row ? Number(row.value) : NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getAllSettings(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM platform_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

function createNotification(userId: number, title: string, body: string, kind = 'info') {
  db.prepare(
    'INSERT INTO notifications (user_id, title, body, kind) VALUES (?, ?, ?, ?)'
  ).run(userId, title, body, kind);
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'K.BISNES WORLD' });
});

// Public platform summary (strictly real SQL counts)
app.get('/api/platform/summary', (_req, res) => {
  const counts = {
    users: (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c,
    products: (
      db.prepare("SELECT COUNT(*) as c FROM products WHERE status = 'active'").get() as { c: number }
    ).c,
    services: (
      db.prepare("SELECT COUNT(*) as c FROM services WHERE status = 'active'").get() as { c: number }
    ).c,
    courses: (db.prepare('SELECT COUNT(*) as c FROM courses').get() as { c: number }).c,
    shops: (db.prepare('SELECT COUNT(*) as c FROM shops').get() as { c: number }).c,
    posts: (
      db.prepare("SELECT COUNT(*) as c FROM social_posts WHERE status = 'published'").get() as {
        c: number;
      }
    ).c,
    orders: (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c,
    hasAdmin:
      (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number })
        .c > 0,
  };
  res.json({ counts, pricing: getAllSettings() });
});

// ==================== AUTHENTICATION ====================

app.post('/api/auth/register', rateLimit('auth', 20, 60_000), (req, res) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const country = typeof req.body.country === 'string' && req.body.country.trim() ? req.body.country.trim() : 'France';
    const language = req.body.language === 'en' ? 'en' : 'fr';
    const requestedRole = typeof req.body.role === 'string' ? req.body.role : 'client';
    const businessName = typeof req.body.businessName === 'string' ? req.body.businessName.trim() : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresse email invalide / Invalid email address' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Mot de passe de 8 caractères minimum requis / Minimum 8 characters password' });
    }
    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Nom complet requis / Full name required' });
    }

    // Never allow self-registration as admin
    const safeRole =
      ALLOWED_ROLES.includes(requestedRole as any) && requestedRole !== 'admin'
        ? requestedRole
        : 'client';

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'Un compte existe déjà avec cet email / Email already registered' });
    }

    const { hash, salt } = hashPassword(password);
    const proStatus = ['vendeur', 'prestataire', 'entreprise'].includes(safeRole)
      ? 'pending'
      : 'none';

    const result = db
      .prepare(
        `INSERT INTO users (email, password_hash, password_salt, full_name, role, country, language, business_name, pro_verification_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(email, hash, salt, fullName, safeRole, country, language, businessName, proStatus);

    const userId = Number(result.lastInsertRowid);
    createNotification(
      userId,
      language === 'en' ? 'Welcome to K.BISNES WORLD' : 'Bienvenue sur K.BISNES WORLD',
      language === 'en'
        ? 'Your account is active. Explore all 8 global services from your dashboard.'
        : 'Votre compte est actif. Explorez les 8 services mondiaux depuis votre tableau de bord.',
      'welcome'
    );

    const user = db
      .prepare(
        `SELECT id, email, full_name, role, country, language, avatar_url, business_name, bio, pro_verification_status, subscription_tier
         FROM users WHERE id = ?`
      )
      .get(userId);

    const token = signToken(userId);
    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Erreur lors de la création du compte' });
  }
});

app.post('/api/auth/login', rateLimit('auth', 25, 60_000), (req, res) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email et mot de passe requis / Email and password required' });
    }

    const row = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as (Record<string, any> | undefined);

    if (!row || !verifyPassword(password, row.password_salt, row.password_hash)) {
      return res.status(401).json({ error: 'Identifiants invalides / Invalid credentials' });
    }

    const token = signToken(row.id);
    const { password_hash: _ph, password_salt: _ps, ...user } = row;
    res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Erreur lors de la connexion' });
  }
});

// First-run admin claim OR ADMIN_SETUP_CODE verification
app.post('/api/auth/claim-admin', rateLimit('auth', 10, 60_000), (req, res) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : 'Administrateur K.BISNES';
    const setupCode = typeof req.body.setupCode === 'string' ? req.body.setupCode.trim() : '';

    const adminCount = (
      db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }
    ).c;

    const envCode = (process.env.ADMIN_SETUP_CODE || '').trim();
    if (envCode) {
      if (setupCode !== envCode) {
        return res.status(403).json({ error: 'Code de configuration administrateur invalide / Invalid admin setup code' });
      }
    } else if (adminCount > 0) {
      return res.status(403).json({
        error: 'Un administrateur est déjà configuré. / An administrator is already configured.',
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      return res.status(400).json({ error: 'Email valide et mot de passe (8+ car.) requis' });
    }

    const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
      | Record<string, any>
      | undefined;

    let userId: number;
    if (existing) {
      if (!verifyPassword(password, existing.password_salt, existing.password_hash)) {
        return res.status(401).json({ error: 'Mot de passe incorrect pour ce compte' });
      }
      db.prepare(
        "UPDATE users SET role = 'admin', pro_verification_status = 'verified' WHERE id = ?"
      ).run(existing.id);
      userId = existing.id;
    } else {
      const { hash, salt } = hashPassword(password);
      const result = db
        .prepare(
          `INSERT INTO users (email, password_hash, password_salt, full_name, role, country, language, pro_verification_status)
           VALUES (?, ?, ?, ?, 'admin', 'International', 'fr', 'verified')`
        )
        .run(email, hash, salt, fullName);
      userId = Number(result.lastInsertRowid);
    }

    const user = db
      .prepare(
        `SELECT id, email, full_name, role, country, language, avatar_url, business_name, bio, pro_verification_status, subscription_tier
         FROM users WHERE id = ?`
      )
      .get(userId);
    const token = signToken(userId);
    res.json({ token, user });
  } catch (err) {
    console.error('Claim admin error:', err);
    res.status(500).json({ error: 'Erreur lors de la configuration administrateur' });
  }
});

app.post('/api/auth/recover-request', rateLimit('auth', 10, 60_000), (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(email) as
    | { id: number; email: string }
    | undefined;

  if (!user) {
    return res.json({
      message:
        'Si un compte correspond à cet email, un code de réinitialisation a été généré.',
    });
  }

  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  db.prepare(
    'INSERT INTO password_resets (user_id, code_hash, expires_at) VALUES (?, ?, ?)'
  ).run(user.id, codeHash, expiresAt);

  // If no external SMTP relay is configured in preview, return code clearly for testing recovery flow
  const hasSmtp = Boolean(process.env.SMTP_HOST);
  res.json({
    message: hasSmtp
      ? 'Code envoyé par email.'
      : 'Aucun relais SMTP configuré en prévisualisation : utilisez ce code temporaire (valide 15 min).',
    previewResetCode: hasSmtp ? undefined : code,
  });
});

app.post('/api/auth/recover-confirm', rateLimit('auth', 10, 60_000), (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body.code === 'string' ? req.body.code.trim() : '';
  const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';

  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' });
  }

  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
    | { id: number }
    | undefined;
  if (!user) {
    return res.status(400).json({ error: 'Code invalide ou expiré.' });
  }

  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const resetRow = db
    .prepare(
      `SELECT id, expires_at FROM password_resets
       WHERE user_id = ? AND code_hash = ? AND used = 0
       ORDER BY id DESC LIMIT 1`
    )
    .get(user.id, codeHash) as { id: number; expires_at: string } | undefined;

  if (!resetRow || new Date(resetRow.expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'Code invalide ou expiré.' });
  }

  const { hash, salt } = hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?').run(
    hash,
    salt,
    user.id
  );
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(resetRow.id);

  res.json({ ok: true, message: 'Mot de passe mis à jour avec succès.' });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

app.put('/api/profile', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const fullName =
    typeof req.body.full_name === 'string' && req.body.full_name.trim().length >= 2
      ? req.body.full_name.trim()
      : user.full_name;
  const country =
    typeof req.body.country === 'string' && req.body.country.trim()
      ? req.body.country.trim()
      : user.country;
  const language = req.body.language === 'en' ? 'en' : 'fr';
  const businessName =
    typeof req.body.business_name === 'string' ? req.body.business_name.trim() : user.business_name;
  const bio = typeof req.body.bio === 'string' ? req.body.bio.trim().slice(0, 600) : user.bio;
  const avatarUrl =
    req.body.avatar_url !== undefined ? sanitizeSafeUrl(req.body.avatar_url) : user.avatar_url;

  let proStatus = user.pro_verification_status;
  if (req.body.requestProVerification === true && proStatus === 'none') {
    proStatus = 'pending';
  }

  db.prepare(
    `UPDATE users
     SET full_name = ?, country = ?, language = ?, business_name = ?, bio = ?, avatar_url = ?, pro_verification_status = ?
     WHERE id = ?`
  ).run(fullName, country, language, businessName, bio, avatarUrl, proStatus, user.id);

  const updated = db
    .prepare(
      `SELECT id, email, full_name, role, country, language, avatar_url, business_name, bio, pro_verification_status, subscription_tier
       FROM users WHERE id = ?`
    )
    .get(user.id);
  res.json({ user: updated });
});

// ==================== K.BISNES MARKET & BUSINESS ====================

app.get('/api/shops', (req, res) => {
  const country = typeof req.query.country === 'string' ? req.query.country.trim() : '';
  const rows = db
    .prepare(
      `SELECT s.*, u.full_name as owner_name, u.pro_verification_status
       FROM shops s
       JOIN users u ON u.id = s.owner_id
       ${country ? 'WHERE s.country = ?' : ''}
       ORDER BY s.id DESC`
    )
    .all(...(country ? [country] : []));
  res.json({ shops: rows });
});

app.post('/api/shops', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  if (!['vendeur', 'entreprise', 'admin'].includes(user.role)) {
    return res.status(403).json({
      error: 'Seuls les comptes Vendeur, Entreprise ou Admin peuvent créer une boutique.',
    });
  }
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const country = typeof req.body.country === 'string' ? req.body.country.trim() : user.country;
  const category = typeof req.body.category === 'string' ? req.body.category.trim() : 'Général';
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';

  if (name.length < 2 || description.length < 5) {
    return res.status(400).json({ error: 'Nom de boutique et description requis.' });
  }

  const verified = user.pro_verification_status === 'verified' ? 1 : 0;
  const result = db
    .prepare(
      'INSERT INTO shops (owner_id, name, country, category, description, verified) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(user.id, name, country, category, description, verified);

  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ shop });
});

app.get('/api/market/products', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const country = typeof req.query.country === 'string' ? req.query.country.trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const shopId = req.query.shopId ? Number(req.query.shopId) : 0;

  const conditions: string[] = ["p.status = 'active'"];
  const args: Array<string | number> = [];

  if (q) {
    conditions.push('(LOWER(p.title) LIKE ? OR LOWER(p.description) LIKE ?)');
    args.push(`%${q}%`, `%${q}%`);
  }
  if (country && country !== 'ALL') {
    conditions.push('p.country = ?');
    args.push(country);
  }
  if (category && category !== 'ALL') {
    conditions.push('p.category = ?');
    args.push(category);
  }
  if (shopId > 0) {
    conditions.push('p.shop_id = ?');
    args.push(shopId);
  }

  const products = db
    .prepare(
      `SELECT p.*, u.full_name as seller_name, u.business_name as seller_business,
              u.pro_verification_status, s.name as shop_name
       FROM products p
       JOIN users u ON u.id = p.seller_id
       LEFT JOIN shops s ON s.id = p.shop_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.id DESC`
    )
    .all(...args);

  res.json({ products });
});

app.post('/api/market/products', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  if (!['vendeur', 'entreprise', 'admin'].includes(user.role)) {
    return res.status(403).json({
      error: 'Rôle Vendeur, Entreprise ou Admin requis pour publier un produit.',
    });
  }

  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
  const price = Number(req.body.price);
  const stock = Math.max(1, Math.floor(Number(req.body.stock) || 1));
  const category = typeof req.body.category === 'string' ? req.body.category.trim() : 'Technologie';
  const country = typeof req.body.country === 'string' ? req.body.country.trim() : user.country;
  const shopId = req.body.shopId ? Number(req.body.shopId) : null;
  const imageUrl = sanitizeSafeUrl(req.body.imageUrl);

  if (title.length < 2 || description.length < 5 || !Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: 'Titre, description et prix positif requis.' });
  }

  if (shopId) {
    const ownedShop = db
      .prepare('SELECT id FROM shops WHERE id = ? AND owner_id = ?')
      .get(shopId, user.id);
    if (!ownedShop && user.role !== 'admin') {
      return res.status(403).json({ error: 'Boutique non autorisée.' });
    }
  }

  const result = db
    .prepare(
      `INSERT INTO products (seller_id, shop_id, title, description, price, category, country, stock, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(user.id, shopId, title, description, price, category, country, stock, imageUrl);

  const product = db
    .prepare('SELECT * FROM products WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ product });
});

app.delete('/api/market/products/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as
    | { id: number; seller_id: number }
    | undefined;
  if (!product) return res.status(404).json({ error: 'Produit introuvable' });
  if (product.seller_id !== req.user!.id && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'Action non autorisée' });
  }
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.post('/api/market/orders', requireAuth, (req: AuthRequest, res) => {
  const buyer = req.user!;
  const productId = Number(req.body.productId);
  const quantity = Math.max(1, Math.floor(Number(req.body.quantity) || 1));
  const shippingAddress =
    typeof req.body.shippingAddress === 'string' ? req.body.shippingAddress.trim() : '';
  const shippingCountry =
    typeof req.body.shippingCountry === 'string' && req.body.shippingCountry.trim()
      ? req.body.shippingCountry.trim()
      : buyer.country;

  if (shippingAddress.length < 5) {
    return res.status(400).json({ error: 'Adresse de livraison complète requise.' });
  }

  const product = db
    .prepare("SELECT * FROM products WHERE id = ? AND status = 'active'")
    .get(productId) as Record<string, any> | undefined;

  if (!product) {
    return res.status(404).json({ error: 'Produit introuvable ou indisponible.' });
  }
  if (product.stock < quantity) {
    return res.status(400).json({ error: 'Stock insuffisant pour la quantité demandée.' });
  }

  const commissionRate = getSettingNumber('sales_commission_pct', 5);
  const subtotal = Number((product.price * quantity).toFixed(2));
  const commissionAmount = Number(((subtotal * commissionRate) / 100).toFixed(2));
  const totalAmount = subtotal;
  const trackingCode = `KB-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${Date.now()
    .toString()
    .slice(-4)}`;
  const invoiceNumber = `INV-${Date.now().toString().slice(-6)}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(quantity, product.id);

    const orderRes = db
      .prepare(
        `INSERT INTO orders (buyer_id, seller_id, product_id, quantity, unit_price, commission_rate, commission_amount, total_amount, currency, shipping_address, shipping_country, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')`
      )
      .run(
        buyer.id,
        product.seller_id,
        product.id,
        quantity,
        product.price,
        commissionRate,
        commissionAmount,
        totalAmount,
        product.currency,
        shippingAddress,
        shippingCountry
      );

    const orderId = Number(orderRes.lastInsertRowid);

    db.prepare(
      `INSERT INTO deliveries (order_id, tracking_code, status, destination_country, destination_address, notes)
       VALUES (?, ?, 'preparing', ?, ?, ?)`
    ).run(
      orderId,
      trackingCode,
      shippingCountry,
      shippingAddress,
      'Dossier logistique créé automatiquement / Shipment created'
    );

    db.prepare(
      `INSERT INTO invoices (invoice_number, user_id, order_id, kind, description, subtotal, platform_fee, total, currency, payment_status, provider_notice)
       VALUES (?, ?, ?, 'marketplace_order', ?, ?, ?, ?, ?, 'awaiting_provider', 'Facture officielle émise — règlement externe via prestataire agréé')`
    ).run(
      invoiceNumber,
      buyer.id,
      orderId,
      `${product.title} × ${quantity}`,
      subtotal,
      commissionAmount,
      totalAmount,
      product.currency
    );

    createNotification(
      product.seller_id,
      'Nouvelle commande reçue',
      `Commande #${orderId} pour "${product.title}" (Suivi : ${trackingCode}).`,
      'order'
    );
    createNotification(
      buyer.id,
      'Commande enregistrée',
      `Facture ${invoiceNumber} générée · Suivi livraison : ${trackingCode}.`,
      'order'
    );

    db.exec('COMMIT');

    res.status(201).json({
      orderId,
      trackingCode,
      invoiceNumber,
      totalAmount,
      commissionAmount,
    });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Order transaction failed:', err);
    res.status(500).json({ error: 'Erreur lors de la création de la commande.' });
  }
});

// ==================== K.BISNES SERVICES ====================

app.get('/api/services', (req, res) => {
  const specialty = typeof req.query.specialty === 'string' ? req.query.specialty.trim() : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const conds: string[] = ["s.status = 'active'"];
  const args: Array<string> = [];

  if (specialty && specialty !== 'ALL') {
    conds.push('s.specialty = ?');
    args.push(specialty);
  }
  if (q) {
    conds.push('(LOWER(s.title) LIKE ? OR LOWER(s.description) LIKE ?)');
    args.push(`%${q}%`, `%${q}%`);
  }

  const services = db
    .prepare(
      `SELECT s.*, u.full_name as provider_name, u.business_name as provider_business, u.pro_verification_status
       FROM services s
       JOIN users u ON u.id = s.provider_id
       WHERE ${conds.join(' AND ')}
       ORDER BY s.id DESC`
    )
    .all(...args);
  res.json({ services });
});

app.post('/api/services', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  if (!['prestataire', 'entreprise', 'admin'].includes(user.role)) {
    return res.status(403).json({
      error: 'Rôle Prestataire, Entreprise ou Admin requis pour publier un service.',
    });
  }

  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const specialty = typeof req.body.specialty === 'string' ? req.body.specialty.trim() : 'Développement informatique';
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
  const startingPrice = Number(req.body.startingPrice);
  const deliveryDays = Math.max(1, Math.floor(Number(req.body.deliveryDays) || 5));
  const country = typeof req.body.country === 'string' ? req.body.country.trim() : user.country;
  const imageUrl = sanitizeSafeUrl(req.body.imageUrl);

  if (title.length < 3 || description.length < 8 || !Number.isFinite(startingPrice) || startingPrice <= 0) {
    return res.status(400).json({ error: 'Titre, description détaillée et tarif valides requis.' });
  }

  const resInsert = db
    .prepare(
      `INSERT INTO services (provider_id, title, specialty, description, starting_price, delivery_days, country, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(user.id, title, specialty, description, startingPrice, deliveryDays, country, imageUrl);

  const service = db
    .prepare('SELECT * FROM services WHERE id = ?')
    .get(Number(resInsert.lastInsertRowid));
  res.status(201).json({ service });
});

app.post('/api/services/:id/request', requireAuth, (req: AuthRequest, res) => {
  const client = req.user!;
  const serviceId = Number(req.params.id);
  const brief = typeof req.body.brief === 'string' ? req.body.brief.trim() : '';
  const budget = Number(req.body.budget);

  const service = db
    .prepare("SELECT * FROM services WHERE id = ? AND status = 'active'")
    .get(serviceId) as Record<string, any> | undefined;
  if (!service) return res.status(404).json({ error: 'Service introuvable.' });
  if (brief.length < 10 || !Number.isFinite(budget) || budget <= 0) {
    return res.status(400).json({ error: 'Cahier des charges (10+ car.) et budget requis.' });
  }

  const feePct = getSettingNumber('service_commission_pct', 8);
  const feeAmount = Number(((budget * feePct) / 100).toFixed(2));
  const invoiceNumber = `SRV-${Date.now().toString().slice(-6)}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

  const result = db
    .prepare(
      `INSERT INTO service_requests (service_id, client_id, provider_id, brief, budget)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(service.id, client.id, service.provider_id, brief, budget);

  db.prepare(
    `INSERT INTO invoices (invoice_number, user_id, order_id, kind, description, subtotal, platform_fee, total, currency, payment_status, provider_notice)
     VALUES (?, ?, NULL, 'service_booking', ?, ?, ?, ?, ?, 'awaiting_provider', 'Devis / facture service émis — règlement sécurisé via prestataire agréé')`
  ).run(
    invoiceNumber,
    client.id,
    `Prestation : ${service.title}`,
    budget,
    feeAmount,
    budget,
    service.currency
  );

  createNotification(
    service.provider_id,
    'Nouvelle demande de prestation',
    `${client.full_name} a sollicité "${service.title}" (Budget : ${budget} EUR).`,
    'service'
  );

  res.status(201).json({
    requestId: Number(result.lastInsertRowid),
    invoiceNumber,
  });
});

app.patch('/api/service-requests/:id', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const status = typeof req.body.status === 'string' ? req.body.status : '';
  if (!['accepted', 'completed', 'declined'].includes(status)) {
    return res.status(400).json({ error: 'Statut invalide' });
  }
  const sr = db.prepare('SELECT * FROM service_requests WHERE id = ?').get(id) as
    | Record<string, any>
    | undefined;
  if (!sr) return res.status(404).json({ error: 'Demande introuvable' });
  if (sr.provider_id !== req.user!.id && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'Action réservée au prestataire.' });
  }

  db.prepare('UPDATE service_requests SET status = ? WHERE id = ?').run(status, id);
  createNotification(
    sr.client_id,
    'Mise à jour prestation',
    `Votre demande #${id} est maintenant : ${status}.`,
    'service'
  );
  res.json({ ok: true });
});

// ==================== K.BISNES ACADEMY ====================

app.get('/api/academy/courses', optionalAuth, (req: AuthRequest, res) => {
  const courses = db.prepare('SELECT * FROM courses ORDER BY id ASC').all() as Array<
    Record<string, any>
  >;

  const userEnrollments = req.user
    ? (db
        .prepare('SELECT * FROM enrollments WHERE user_id = ?')
        .all(req.user.id) as Array<Record<string, any>>)
    : [];

  const enrollmentMap = new Map(userEnrollments.map((e) => [e.course_id, e]));

  const payload = courses.map((c) => {
    const enr = enrollmentMap.get(c.id);
    return {
      ...c,
      quiz_options: JSON.parse(c.quiz_options_json),
      enrollment: enr || null,
    };
  });

  res.json({ courses: payload });
});

app.post('/api/academy/courses', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  if (!['admin', 'entreprise', 'prestataire'].includes(user.role)) {
    return res.status(403).json({ error: 'Rôle formateur/entreprise ou admin requis.' });
  }

  const titleFr = typeof req.body.title_fr === 'string' ? req.body.title_fr.trim() : '';
  const titleEn = typeof req.body.title_en === 'string' ? req.body.title_en.trim() : titleFr;
  const category = typeof req.body.category === 'string' ? req.body.category.trim() : 'Business';
  const level = typeof req.body.level === 'string' ? req.body.level.trim() : 'Intermédiaire';
  const durationHours = Math.max(1, Math.floor(Number(req.body.duration_hours) || 4));
  const descriptionFr = typeof req.body.description_fr === 'string' ? req.body.description_fr.trim() : '';
  const descriptionEn = typeof req.body.description_en === 'string' ? req.body.description_en.trim() : descriptionFr;
  const lessonFr = typeof req.body.lesson_content_fr === 'string' ? req.body.lesson_content_fr.trim() : '';
  const lessonEn = typeof req.body.lesson_content_en === 'string' ? req.body.lesson_content_en.trim() : lessonFr;
  const quizQuestionFr = typeof req.body.quiz_question_fr === 'string' ? req.body.quiz_question_fr.trim() : '';
  const quizQuestionEn = typeof req.body.quiz_question_en === 'string' ? req.body.quiz_question_en.trim() : quizQuestionFr;
  const quizOptions = Array.isArray(req.body.quiz_options) ? req.body.quiz_options.map(String) : [];
  const quizCorrectIndex = Math.max(0, Math.floor(Number(req.body.quiz_correct_index) || 0));

  if (
    titleFr.length < 3 ||
    descriptionFr.length < 10 ||
    lessonFr.length < 15 ||
    quizQuestionFr.length < 5 ||
    quizOptions.length < 2
  ) {
    return res.status(400).json({ error: 'Informations complètes du module et quiz requis.' });
  }

  const resInsert = db
    .prepare(
      `INSERT INTO courses (
        instructor_id, title_fr, title_en, category, level, duration_hours,
        description_fr, description_en, lesson_content_fr, lesson_content_en,
        quiz_question_fr, quiz_question_en, quiz_options_json, quiz_correct_index, price
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      user.id,
      titleFr,
      titleEn,
      category,
      level,
      durationHours,
      descriptionFr,
      descriptionEn,
      lessonFr,
      lessonEn,
      quizQuestionFr,
      quizQuestionEn,
      JSON.stringify(quizOptions),
      quizCorrectIndex
    );

  res.status(201).json({ courseId: Number(resInsert.lastInsertRowid) });
});

app.post('/api/academy/courses/:id/submit-quiz', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const courseId = Number(req.params.id);
  const selectedIndex = Number(req.body.selectedIndex);

  const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId) as
    | Record<string, any>
    | undefined;
  if (!course) return res.status(404).json({ error: 'Formation introuvable.' });

  const passed = selectedIndex === course.quiz_correct_index ? 1 : 0;
  const score = passed ? 100 : 0;
  const certificateCode = passed
    ? `KB-CERT-${courseId}-${user.id}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
    : '';
  const completedAt = passed ? new Date().toISOString() : '';

  db.prepare(
    `INSERT INTO enrollments (course_id, user_id, score, passed, certificate_code, completed_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(course_id, user_id) DO UPDATE SET
       score = excluded.score,
       passed = MAX(enrollments.passed, excluded.passed),
       certificate_code = CASE WHEN enrollments.certificate_code != '' THEN enrollments.certificate_code ELSE excluded.certificate_code END,
       completed_at = CASE WHEN enrollments.completed_at != '' THEN enrollments.completed_at ELSE excluded.completed_at END`
  ).run(courseId, user.id, score, passed, certificateCode, completedAt);

  const enrollment = db
    .prepare('SELECT * FROM enrollments WHERE course_id = ? AND user_id = ?')
    .get(courseId, user.id) as Record<string, any>;

  if (passed) {
    createNotification(
      user.id,
      'Certificat K.BISNES Academy délivré',
      `Félicitations ! Votre certificat (${enrollment.certificate_code}) pour "${course.title_fr}" est validé.`,
      'certificate'
    );
  }

  res.json({ passed: Boolean(passed), score, enrollment });
});

// ==================== K.BISNES SOCIAL ====================

app.get('/api/social/posts', optionalAuth, (req: AuthRequest, res) => {
  const posts = db
    .prepare(
      `SELECT p.*, u.full_name as author_name, u.role as author_role, u.country as author_country,
              u.pro_verification_status as author_verified, u.avatar_url as author_avatar,
              (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) as likes_count,
              (SELECT COUNT(*) FROM post_comments pc WHERE pc.post_id = p.id) as comments_count
       FROM social_posts p
       JOIN users u ON u.id = p.author_id
       WHERE p.status = 'published'
       ORDER BY p.id DESC`
    )
    .all() as Array<Record<string, any>>;

  const likedPostIds = new Set<number>();
  const followingIds = new Set<number>();

  if (req.user) {
    const likes = db
      .prepare('SELECT post_id FROM post_likes WHERE user_id = ?')
      .all(req.user.id) as Array<{ post_id: number }>;
    likes.forEach((l) => likedPostIds.add(l.post_id));

    const follows = db
      .prepare('SELECT following_id FROM follows WHERE follower_id = ?')
      .all(req.user.id) as Array<{ following_id: number }>;
    follows.forEach((f) => followingIds.add(f.following_id));
  }

  const enriched = posts.map((post) => {
    const comments = db
      .prepare(
        `SELECT c.*, u.full_name as author_name
         FROM post_comments c
         JOIN users u ON u.id = c.user_id
         WHERE c.post_id = ?
         ORDER BY c.id ASC`
      )
      .all(post.id);
    return {
      ...post,
      liked_by_me: likedPostIds.has(post.id),
      following_author: followingIds.has(post.author_id),
      comments,
    };
  });

  res.json({ posts: enriched });
});

app.post('/api/social/posts', requireAuth, (req: AuthRequest, res) => {
  const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
  const mediaUrl = sanitizeSafeUrl(req.body.mediaUrl);
  const mediaType =
    mediaUrl && (req.body.mediaType === 'video' ? 'video' : 'image') || 'none';

  if (content.length < 2) {
    return res.status(400).json({ error: 'Contenu de publication requis.' });
  }

  const result = db
    .prepare(
      'INSERT INTO social_posts (author_id, content, media_url, media_type) VALUES (?, ?, ?, ?)'
    )
    .run(req.user!.id, content, mediaUrl, mediaType);

  res.status(201).json({ postId: Number(result.lastInsertRowid) });
});

app.post('/api/social/posts/:id/like', requireAuth, (req: AuthRequest, res) => {
  const postId = Number(req.params.id);
  const existing = db
    .prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?')
    .get(postId, req.user!.id);
  if (existing) {
    db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').run(
      postId,
      req.user!.id
    );
    return res.json({ liked: false });
  }
  db.prepare('INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)').run(postId, req.user!.id);
  res.json({ liked: true });
});

app.post('/api/social/posts/:id/comment', requireAuth, (req: AuthRequest, res) => {
  const postId = Number(req.params.id);
  const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
  if (content.length < 1) return res.status(400).json({ error: 'Commentaire requis.' });

  const post = db.prepare('SELECT author_id FROM social_posts WHERE id = ?').get(postId) as
    | { author_id: number }
    | undefined;
  if (!post) return res.status(404).json({ error: 'Publication introuvable.' });

  db.prepare('INSERT INTO post_comments (post_id, user_id, content) VALUES (?, ?, ?)').run(
    postId,
    req.user!.id,
    content
  );

  if (post.author_id !== req.user!.id) {
    createNotification(
      post.author_id,
      'Nouveau commentaire',
      `${req.user!.full_name} a commenté votre publication.`,
      'social'
    );
  }
  res.status(201).json({ ok: true });
});

app.post('/api/social/follow/:userId', requireAuth, (req: AuthRequest, res) => {
  const targetId = Number(req.params.userId);
  if (targetId === req.user!.id) {
    return res.status(400).json({ error: 'Impossible de se suivre soi-même.' });
  }
  const existing = db
    .prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?')
    .get(req.user!.id, targetId);
  if (existing) {
    db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(
      req.user!.id,
      targetId
    );
    return res.json({ following: false });
  }
  db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)').run(
    req.user!.id,
    targetId
  );
  createNotification(
    targetId,
    'Nouvel abonné',
    `${req.user!.full_name} suit désormais votre compte.`,
    'social'
  );
  res.json({ following: true });
});

app.post('/api/social/report', requireAuth, (req: AuthRequest, res) => {
  const targetType = req.body.targetType === 'product' ? 'product' : 'post';
  const targetId = Number(req.body.targetId);
  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
  if (!targetId || reason.length < 4) {
    return res.status(400).json({ error: 'Motif de signalement requis.' });
  }

  db.prepare(
    'INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES (?, ?, ?, ?)'
  ).run(req.user!.id, targetType, targetId, reason);
  res.status(201).json({ ok: true });
});

app.get('/api/social/directory', requireAuth, (_req: AuthRequest, res) => {
  const users = db
    .prepare(
      `SELECT id, full_name, role, country, business_name, pro_verification_status
       FROM users ORDER BY id DESC LIMIT 100`
    )
    .all();
  res.json({ users });
});

// ==================== K.BISNES PAY & DELIVERY ====================

app.get('/api/pay/invoices', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const invoices =
    user.role === 'admin'
      ? db
          .prepare(
            `SELECT i.*, u.full_name as user_name, u.email as user_email
             FROM invoices i JOIN users u ON u.id = i.user_id ORDER BY i.id DESC`
          )
          .all()
      : db
          .prepare('SELECT * FROM invoices WHERE user_id = ? ORDER BY id DESC')
          .all(user.id);

  res.json({
    invoices,
    pricing: getAllSettings(),
  });
});

app.post('/api/pay/subscription-invoice', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const plan = typeof req.body.plan === 'string' ? req.body.plan : '';
  const planConfig: Record<string, { settingKey: string; label: string; fallback: number }> = {
    premium: { settingKey: 'premium_monthly_eur', label: 'Abonnement K.BISNES Premium', fallback: 29 },
    shop_pro: { settingKey: 'shop_pro_monthly_eur', label: 'Abonnement Boutique Pro', fallback: 49 },
    ai_pro: { settingKey: 'ai_pro_monthly_eur', label: 'Pack K.BISNES AI Avancé', fallback: 19 },
    sponsored_ad: { settingKey: 'sponsored_ad_eur', label: 'Campagne Publicité Professionnelle', fallback: 19 },
  };
  const cfg = planConfig[plan];
  if (!cfg) return res.status(400).json({ error: 'Formule invalide.' });

  const amount = getSettingNumber(cfg.settingKey, cfg.fallback);
  const invoiceNumber = `SUB-${Date.now().toString().slice(-6)}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

  db.prepare(
    `INSERT INTO invoices (invoice_number, user_id, order_id, kind, description, subtotal, platform_fee, total, currency, payment_status, provider_notice)
     VALUES (?, ?, NULL, ?, ?, ?, 0, ?, 'EUR', 'awaiting_provider', 'Facture d’abonnement émise — activation après règlement prestataire agréé')`
  ).run(invoiceNumber, user.id, plan, cfg.label, amount, amount);

  res.status(201).json({ invoiceNumber, amount });
});

app.get('/api/delivery/track/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const shipment = db
    .prepare(
      `SELECT d.tracking_code, d.carrier_name, d.status, d.destination_country, d.notes, d.updated_at,
              o.id as order_id, p.title as product_title
       FROM deliveries d
       JOIN orders o ON o.id = d.order_id
       JOIN products p ON p.id = o.product_id
       WHERE UPPER(d.tracking_code) = ?`
    )
    .get(code);

  if (!shipment) {
    return res.status(404).json({ error: 'Numéro de suivi introuvable.' });
  }
  res.json({ shipment });
});

app.get('/api/delivery/shipments', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const rows =
    user.role === 'admin'
      ? db
          .prepare(
            `SELECT d.*, o.buyer_id, o.seller_id, o.total_amount, p.title as product_title,
                    ub.full_name as buyer_name, us.full_name as seller_name
             FROM deliveries d
             JOIN orders o ON o.id = d.order_id
             JOIN products p ON p.id = o.product_id
             JOIN users ub ON ub.id = o.buyer_id
             JOIN users us ON us.id = o.seller_id
             ORDER BY d.id DESC`
          )
          .all()
      : db
          .prepare(
            `SELECT d.*, o.buyer_id, o.seller_id, o.total_amount, p.title as product_title,
                    ub.full_name as buyer_name, us.full_name as seller_name
             FROM deliveries d
             JOIN orders o ON o.id = d.order_id
             JOIN products p ON p.id = o.product_id
             JOIN users ub ON ub.id = o.buyer_id
             JOIN users us ON us.id = o.seller_id
             WHERE o.buyer_id = ? OR o.seller_id = ?
             ORDER BY d.id DESC`
          )
          .all(user.id, user.id);
  res.json({ shipments: rows });
});

app.patch('/api/delivery/:id/status', requireAuth, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const status = typeof req.body.status === 'string' ? req.body.status : '';
  const carrierName = typeof req.body.carrierName === 'string' ? req.body.carrierName.trim() : '';
  const notes = typeof req.body.notes === 'string' ? req.body.notes.trim() : '';

  if (!['preparing', 'in_transit', 'out_for_delivery', 'delivered'].includes(status)) {
    return res.status(400).json({ error: 'Statut de livraison invalide.' });
  }

  const row = db
    .prepare(
      `SELECT d.*, o.seller_id, o.buyer_id FROM deliveries d JOIN orders o ON o.id = d.order_id WHERE d.id = ?`
    )
    .get(id) as Record<string, any> | undefined;

  if (!row) return res.status(404).json({ error: 'Livraison introuvable.' });
  if (row.seller_id !== req.user!.id && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'Action réservée au vendeur ou à l’administrateur.' });
  }

  db.prepare(
    `UPDATE deliveries
     SET status = ?, carrier_name = COALESCE(NULLIF(?, ''), carrier_name), notes = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(status, carrierName, notes, id);

  createNotification(
    row.buyer_id,
    'Statut de livraison mis à jour',
    `Colis ${row.tracking_code} : statut "${status}".`,
    'delivery'
  );

  res.json({ ok: true });
});

// ==================== DASHBOARD, MESSAGES & NOTIFICATIONS ====================

app.get('/api/dashboard/overview', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;

  const myOrders = db
    .prepare(
      `SELECT o.*, p.title as product_title, d.tracking_code, d.status as delivery_status
       FROM orders o
       JOIN products p ON p.id = o.product_id
       LEFT JOIN deliveries d ON d.order_id = o.id
       WHERE o.buyer_id = ? ORDER BY o.id DESC`
    )
    .all(user.id);

  const mySales = db
    .prepare(
      `SELECT o.*, p.title as product_title, u.full_name as buyer_name, d.tracking_code, d.status as delivery_status
       FROM orders o
       JOIN products p ON p.id = o.product_id
       JOIN users u ON u.id = o.buyer_id
       LEFT JOIN deliveries d ON d.order_id = o.id
       WHERE o.seller_id = ? ORDER BY o.id DESC`
    )
    .all(user.id);

  const myProducts = db
    .prepare('SELECT * FROM products WHERE seller_id = ? ORDER BY id DESC')
    .all(user.id);

  const myShops = db
    .prepare('SELECT * FROM shops WHERE owner_id = ? ORDER BY id DESC')
    .all(user.id);

  const myServices = db
    .prepare('SELECT * FROM services WHERE provider_id = ? ORDER BY id DESC')
    .all(user.id);

  const myServiceRequests = db
    .prepare(
      `SELECT sr.*, s.title as service_title, uc.full_name as client_name, up.full_name as provider_name
       FROM service_requests sr
       JOIN services s ON s.id = sr.service_id
       JOIN users uc ON uc.id = sr.client_id
       JOIN users up ON up.id = sr.provider_id
       WHERE sr.client_id = ? OR sr.provider_id = ?
       ORDER BY sr.id DESC`
    )
    .all(user.id, user.id);

  const myCertificates = db
    .prepare(
      `SELECT e.*, c.title_fr, c.title_en, c.category
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       WHERE e.user_id = ? AND e.passed = 1
       ORDER BY e.id DESC`
    )
    .all(user.id);

  const revenueRow = db
    .prepare(
      `SELECT COALESCE(SUM(total_amount - commission_amount), 0) as net_sales,
              COALESCE(SUM(commission_amount), 0) as total_commissions
       FROM orders WHERE seller_id = ?`
    )
    .get(user.id) as { net_sales: number; total_commissions: number };

  const unreadMessages = (
    db
      .prepare('SELECT COUNT(*) as c FROM messages WHERE recipient_id = ? AND is_read = 0')
      .get(user.id) as { c: number }
  ).c;

  const unreadNotifications = (
    db
      .prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(user.id) as { c: number }
  ).c;

  res.json({
    stats: {
      ordersCount: myOrders.length,
      salesCount: mySales.length,
      productsCount: myProducts.length,
      servicesCount: myServices.length,
      netSalesEur: Number(revenueRow.net_sales.toFixed(2)),
      commissionsPaidEur: Number(revenueRow.total_commissions.toFixed(2)),
      unreadMessages,
      unreadNotifications,
      certificatesCount: myCertificates.length,
    },
    myOrders,
    mySales,
    myProducts,
    myShops,
    myServices,
    myServiceRequests,
    myCertificates,
  });
});

app.get('/api/messages', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const rows = db
    .prepare(
      `SELECT m.*, us.full_name as sender_name, ur.full_name as recipient_name
       FROM messages m
       JOIN users us ON us.id = m.sender_id
       JOIN users ur ON ur.id = m.recipient_id
       WHERE m.sender_id = ? OR m.recipient_id = ?
       ORDER BY m.id DESC`
    )
    .all(userId, userId);

  db.prepare('UPDATE messages SET is_read = 1 WHERE recipient_id = ?').run(userId);
  res.json({ messages: rows });
});

app.post('/api/messages', requireAuth, (req: AuthRequest, res) => {
  const recipientId = Number(req.body.recipientId);
  const subject = typeof req.body.subject === 'string' ? req.body.subject.trim() : '';
  const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
  if (!recipientId || body.length < 1) {
    return res.status(400).json({ error: 'Destinataire et message requis.' });
  }
  const recipient = db.prepare('SELECT id FROM users WHERE id = ?').get(recipientId);
  if (!recipient) return res.status(404).json({ error: 'Destinataire introuvable.' });

  db.prepare(
    'INSERT INTO messages (sender_id, recipient_id, subject, body) VALUES (?, ?, ?, ?)'
  ).run(req.user!.id, recipientId, subject, body);

  createNotification(
    recipientId,
    'Nouveau message privé',
    `${req.user!.full_name} vous a envoyé un message.`,
    'message'
  );
  res.status(201).json({ ok: true });
});

app.get('/api/notifications', requireAuth, (req: AuthRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50')
    .all(req.user!.id);
  res.json({ notifications: rows });
});

app.patch('/api/notifications/read-all', requireAuth, (req: AuthRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

// ==================== K.BISNES AI ====================

app.post('/api/ai/chat', rateLimit('ai', 20, 60_000), optionalAuth, async (req: AuthRequest, res) => {
  try {
    const mode = (typeof req.body.mode === 'string' ? req.body.mode : 'assistant') as AiMode;
    const prompt = typeof req.body.prompt === 'string' ? req.body.prompt.trim() : '';
    const targetLang = typeof req.body.targetLang === 'string' ? req.body.targetLang : 'English';
    const documentText = typeof req.body.documentText === 'string' ? req.body.documentText : '';
    const uiLang = req.body.uiLang === 'en' ? 'en' : 'fr';
    const history = Array.isArray(req.body.history) ? req.body.history : [];

    if (!prompt && !documentText.trim()) {
      return res.status(400).json({ error: 'Veuillez saisir une demande ou un document.' });
    }

    const answer = await runKbisnesAI({
      mode,
      prompt: prompt || 'Analyse ce document.',
      targetLang,
      documentText,
      history,
      uiLang,
    });

    if (req.user) {
      db.prepare(
        'INSERT INTO ai_history (user_id, mode, prompt, response) VALUES (?, ?, ?, ?)'
      ).run(req.user.id, mode, prompt.slice(0, 2000), answer.slice(0, 12000));
    }

    res.json({ answer });
  } catch (err: any) {
    console.error('Gemini AI error:', err);
    res.status(502).json({
      error:
        err?.message ||
        'Le service K.BISNES AI est momentanément indisponible. Vérifiez la clé GEMINI_API_KEY dans les secrets.',
    });
  }
});

app.post('/api/ai/tts', rateLimit('ai', 15, 60_000), async (req, res) => {
  try {
    const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
    const voiceName = req.body.voiceName || 'Kore';
    if (!text) return res.status(400).json({ error: 'Texte requis pour la synthèse vocale.' });

    const audioBase64 = await generateSpeechWav({ text, voiceName });
    res.json({ audioBase64, mimeType: 'audio/wav' });
  } catch (err: any) {
    console.error('Gemini TTS error:', err);
    res.status(502).json({ error: err?.message || 'Erreur de synthèse vocale.' });
  }
});

app.post('/api/ai/transcribe', rateLimit('ai', 15, 60_000), async (req, res) => {
  try {
    const base64Audio = typeof req.body.base64Audio === 'string' ? req.body.base64Audio : '';
    const mimeType = typeof req.body.mimeType === 'string' ? req.body.mimeType : 'audio/webm';
    if (!base64Audio) return res.status(400).json({ error: 'Audio requis.' });

    const transcript = await transcribeAudioBase64({ base64Audio, mimeType });
    res.json({ transcript });
  } catch (err: any) {
    console.error('Gemini Transcribe error:', err);
    res.status(502).json({ error: err?.message || 'Erreur de transcription audio.' });
  }
});

app.get('/api/ai/history', requireAuth, (req: AuthRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM ai_history WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(req.user!.id);
  res.json({ history: rows });
});

// ==================== ADMIN CONSOLE (STRICTLY PROTECTED) ====================

app.get('/api/admin/overview', requireAdmin, (_req: AuthRequest, res) => {
  const users = db
    .prepare(
      `SELECT id, email, full_name, role, country, language, business_name, pro_verification_status, subscription_tier, created_at
       FROM users ORDER BY id DESC`
    )
    .all();

  const products = db
    .prepare(
      `SELECT p.*, u.full_name as seller_name
       FROM products p JOIN users u ON u.id = p.seller_id ORDER BY p.id DESC`
    )
    .all();

  const posts = db
    .prepare(
      `SELECT sp.*, u.full_name as author_name
       FROM social_posts sp JOIN users u ON u.id = sp.author_id ORDER BY sp.id DESC`
    )
    .all();

  const reports = db
    .prepare(
      `SELECT r.*, u.full_name as reporter_name
       FROM reports r JOIN users u ON u.id = r.reporter_id ORDER BY r.id DESC`
    )
    .all();

  const revenueStats = db
    .prepare(
      `SELECT COUNT(*) as total_orders,
              COALESCE(SUM(total_amount), 0) as gross_volume,
              COALESCE(SUM(commission_amount), 0) as platform_commissions
       FROM orders`
    )
    .get() as { total_orders: number; gross_volume: number; platform_commissions: number };

  res.json({
    users,
    products,
    posts,
    reports,
    settings: getAllSettings(),
    revenueStats,
  });
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthRequest, res) => {
  const targetId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as
    | Record<string, any>
    | undefined;
  if (!existing) return res.status(404).json({ error: 'Utilisateur introuvable' });

  const role =
    typeof req.body.role === 'string' && ALLOWED_ROLES.includes(req.body.role as any)
      ? req.body.role
      : existing.role;
  const proStatus =
    typeof req.body.pro_verification_status === 'string' &&
    ['none', 'pending', 'verified', 'rejected'].includes(req.body.pro_verification_status)
      ? req.body.pro_verification_status
      : existing.pro_verification_status;
  const tier =
    typeof req.body.subscription_tier === 'string' &&
    ['free', 'premium', 'shop_pro', 'enterprise'].includes(req.body.subscription_tier)
      ? req.body.subscription_tier
      : existing.subscription_tier;

  db.prepare(
    'UPDATE users SET role = ?, pro_verification_status = ?, subscription_tier = ? WHERE id = ?'
  ).run(role, proStatus, tier, targetId);

  if (proStatus === 'verified') {
    db.prepare('UPDATE shops SET verified = 1 WHERE owner_id = ?').run(targetId);
    createNotification(
      targetId,
      'Compte professionnel validé',
      'Votre statut professionnel a été approuvé par l’administration K.BISNES WORLD.',
      'verification'
    );
  }

  res.json({ ok: true });
});

app.patch('/api/admin/settings', requireAdmin, (req: AuthRequest, res) => {
  const allowedKeys = [
    'sales_commission_pct',
    'service_commission_pct',
    'premium_monthly_eur',
    'shop_pro_monthly_eur',
    'sponsored_ad_eur',
    'ai_pro_monthly_eur',
  ];

  const update = db.prepare(
    `INSERT INTO platform_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  );

  for (const key of allowedKeys) {
    if (req.body[key] !== undefined) {
      const num = Number(req.body[key]);
      if (Number.isFinite(num) && num >= 0 && num <= 10000) {
        update.run(key, String(num));
      }
    }
  }

  res.json({ settings: getAllSettings() });
});

app.patch('/api/admin/posts/:id', requireAdmin, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const status = req.body.status === 'hidden' ? 'hidden' : 'published';
  db.prepare('UPDATE social_posts SET status = ? WHERE id = ?').run(status, id);
  res.json({ ok: true });
});

app.patch('/api/admin/reports/:id', requireAdmin, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const status = req.body.status === 'dismissed' ? 'dismissed' : 'resolved';
  db.prepare('UPDATE reports SET status = ? WHERE id = ?').run(status, id);
  res.json({ ok: true });
});

// ==================== VITE / STATIC SERVING ====================

const PORT = 3000;

async function startServer() {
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
    console.log(`K.BISNES WORLD server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
