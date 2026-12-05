import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'kbisnes.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'client',
      country TEXT NOT NULL DEFAULT 'France',
      language TEXT NOT NULL DEFAULT 'fr',
      avatar_url TEXT DEFAULT '',
      business_name TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      pro_verification_status TEXT NOT NULL DEFAULT 'none',
      pro_verification_note TEXT DEFAULT '',
      subscription_tier TEXT NOT NULL DEFAULT 'free',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      shop_id INTEGER REFERENCES shops(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'EUR',
      category TEXT NOT NULL,
      country TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 1,
      image_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price REAL NOT NULL,
      commission_rate REAL NOT NULL,
      commission_amount REAL NOT NULL,
      total_amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'EUR',
      shipping_address TEXT NOT NULL,
      shipping_country TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS deliveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
      tracking_code TEXT NOT NULL UNIQUE,
      carrier_name TEXT NOT NULL DEFAULT 'K.BISNES Express',
      courier_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'preparing',
      destination_country TEXT NOT NULL,
      destination_address TEXT NOT NULL,
      notes TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      kind TEXT NOT NULL,
      description TEXT NOT NULL,
      subtotal REAL NOT NULL,
      platform_fee REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'EUR',
      payment_status TEXT NOT NULL DEFAULT 'awaiting_provider',
      provider_notice TEXT NOT NULL DEFAULT 'Facture émise — règlement via prestataire agréé',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      specialty TEXT NOT NULL,
      description TEXT NOT NULL,
      starting_price REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'EUR',
      delivery_days INTEGER NOT NULL DEFAULT 5,
      country TEXT NOT NULL,
      image_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS service_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      provider_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      brief TEXT NOT NULL,
      budget REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'requested',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      instructor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      title_fr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      category TEXT NOT NULL,
      level TEXT NOT NULL,
      duration_hours INTEGER NOT NULL DEFAULT 4,
      description_fr TEXT NOT NULL,
      description_en TEXT NOT NULL,
      lesson_content_fr TEXT NOT NULL,
      lesson_content_en TEXT NOT NULL,
      quiz_question_fr TEXT NOT NULL,
      quiz_question_en TEXT NOT NULL,
      quiz_options_json TEXT NOT NULL,
      quiz_correct_index INTEGER NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      image_url TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      score INTEGER DEFAULT 0,
      passed INTEGER NOT NULL DEFAULT 0,
      certificate_code TEXT DEFAULT '',
      completed_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(course_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS social_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      media_url TEXT DEFAULT '',
      media_type TEXT DEFAULT 'none',
      status TEXT NOT NULL DEFAULT 'published',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS post_likes (
      post_id INTEGER NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS post_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS follows (
      follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (follower_id, following_id)
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL,
      prompt TEXT NOT NULL,
      response TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Seed configurable monetization settings if missing
  const defaultSettings: Array<[string, string]> = [
    ['sales_commission_pct', '5'],
    ['service_commission_pct', '8'],
    ['premium_monthly_eur', '29'],
    ['shop_pro_monthly_eur', '49'],
    ['sponsored_ad_eur', '19'],
    ['ai_pro_monthly_eur', '19'],
  ];

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)'
  );
  for (const [k, v] of defaultSettings) {
    insertSetting.run(k, v);
  }

  // Seed official K.BISNES ACADEMY curriculum modules (platform-authored courses, no fake users)
  const courseCountRow = db.prepare('SELECT COUNT(*) as cnt FROM courses').get() as { cnt: number };
  if (courseCountRow.cnt === 0) {
    const insertCourse = db.prepare(`
      INSERT INTO courses (
        instructor_id, title_fr, title_en, category, level, duration_hours,
        description_fr, description_en, lesson_content_fr, lesson_content_en,
        quiz_question_fr, quiz_question_en, quiz_options_json, quiz_correct_index, price, image_url
      ) VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertCourse.run(
      'Commerce International & Export Numérique',
      'International Trade & Digital Export',
      'Business',
      'Intermédiaire / Intermediate',
      6,
      'Maîtrisez les flux transfrontaliers, la conformité douanière, la tarification multi-devises et la logistique internationale.',
      'Master cross-border flows, customs compliance, multi-currency pricing, and international logistics.',
      'Le commerce international numérique repose sur trois piliers : une fiche produit normalisée (code HS, poids net, origine), une politique tarifaire claire intégrant les frais de livraison et commissions, et un suivi logistique transparent avec numéros de suivi vérifiables. Sur K.BISNES WORLD, chaque commande génère une facture horodatée et un dossier de livraison relié à votre boutique.',
      'Digital international commerce rests on three pillars: standardized product records (HS code, net weight, origin), transparent pricing factoring shipping and platform commissions, and verifiable logistics tracking. On K.BISNES WORLD, every order generates a timestamped invoice and a delivery record linked to your storefront.',
      'Quel élément est indispensable pour sécuriser une expédition commerciale internationale ?',
      'Which element is essential to secure an international commercial shipment?',
      JSON.stringify([
        'Un code de suivi vérifiable et une facture détaillée / Verifiable tracking code and itemized invoice',
        'Un paiement informel sans reçu / Informal payment without receipt',
        'L’absence de pays d’origine / Omitting country of origin'
      ]),
      0,
      0,
      '/src/assets/images/academy_executive_course_1796510927616.jpg'
    );

    insertCourse.run(
      'Architecture IA Appliquée aux Entreprises',
      'Applied AI Architecture for Enterprises',
      'Intelligence Artificielle',
      'Avancé / Advanced',
      8,
      'Déployez des assistants intelligents sécurisés côté serveur pour le support client, la traduction multilingue et l’analyse documentaire.',
      'Deploy secure server-side intelligent assistants for customer support, multilingual translation, and document analysis.',
      'Une intégration d’intelligence artificielle professionnelle ne doit jamais exposer de clés API dans le navigateur. Toutes les requêtes transitent par un serveur applicatif authentifié qui applique le contrôle d’accès, la journalisation et le formatage structuré des réponses. L’usage combiné du texte, de l’analyse documentaire et de la synthèse vocale augmente la productivité opérationnelle.',
      'Professional AI integration must never expose API keys in the browser. All requests pass through an authenticated application server that enforces access control, auditing, and structured response formatting. Combining text, document analysis, and speech synthesis boosts operational productivity.',
      'Où doivent impérativement être conservées les clés API d’un modèle d’intelligence artificielle ?',
      'Where must API keys for an artificial intelligence model always be kept?',
      JSON.stringify([
        'Dans le code JavaScript du navigateur / In browser JavaScript code',
        'Exclusivement côté serveur dans les variables d’environnement / Exclusively server-side in environment variables',
        'Dans les commentaires HTML / Inside HTML comments'
      ]),
      1,
      0,
      '/src/assets/images/services_creative_studio_1796510927967.jpg'
    );

    insertCourse.run(
      'Cybersécurité & Gouvernance des Plateformes',
      'Cybersecurity & Platform Governance',
      'Sécurité',
      'Fondamental / Core',
      5,
      'Protégez les comptes utilisateurs, validez les entrées, sécurisez les rôles et prévenez la fraude sur les places de marché.',
      'Protect user accounts, validate inputs, enforce role-based access, and prevent marketplace fraud.',
      'La sécurité d’une super-application repose sur le principe du moindre privilège : chaque route sensible vérifie l’identité et le rôle de l’utilisateur côté serveur, les mots de passe sont hachés avec un algorithme résistant (scrypt/bcrypt) avec sel unique, et toutes les requêtes SQL utilisent des paramètres liés pour éliminer toute injection.',
      'Super-app security relies on least privilege: every sensitive route verifies identity and role server-side, passwords are hashed using a memory-hard algorithm (scrypt/bcrypt) with a unique salt, and all SQL queries use bound parameters to eliminate injection.',
      'Quelle pratique protège efficacement les requêtes SQL contre les injections ?',
      'Which practice effectively protects SQL queries against injection?',
      JSON.stringify([
        'La concaténation directe de chaînes / Direct string concatenation',
        'Les requêtes paramétrées / Parameterized prepared statements',
        'La désactivation de l’authentification / Disabling authentication'
      ]),
      1,
      0,
      '/src/assets/images/kbisnes_hero_globe_1796510926633.jpg'
    );
  }
}
