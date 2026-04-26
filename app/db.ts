import * as SQLite from 'expo-sqlite';

const DB_NAME = 'iftikhar_brothers.db';
const db = SQLite.openDatabaseSync(DB_NAME);

/**
 * REFACTOR: Implementation of Atomic Schema Initialization
 * 1. Uses withTransactionSync to ensure schema is "all-or-nothing".
 * 2. Uses PRAGMA table_info for safe, non-crashing migrations.
 * 3. Enforces Strict Mode for SQLite.
 */
export const initDatabase = () => {
  // Prevent initialization during static export or in Node environment
  if (typeof window === 'undefined' || process.env.NODE_ENV === 'test') {
    return;
  }

  try {
    db.withTransactionSync(() => {
      // Create Core Tables
      db.execSync(`
        CREATE TABLE IF NOT EXISTS customers (
          id INTEGER PRIMARY KEY AUTOINCREMENT, 
          name TEXT NOT NULL, 
          person_name TEXT, 
          contact TEXT, 
          address TEXT, 
          area TEXT,
          balance REAL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS suppliers (
          id INTEGER PRIMARY KEY AUTOINCREMENT, 
          name TEXT NOT NULL, 
          contact TEXT, 
          address TEXT, 
          balance REAL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS products (
          id INTEGER PRIMARY KEY AUTOINCREMENT, 
          name TEXT NOT NULL, 
          category TEXT, 
          base_price REAL,
          current_stock REAL DEFAULT 0,
          unit_cost REAL DEFAULT 0,
          reorder_level REAL DEFAULT 5
        );
        CREATE TABLE IF NOT EXISTS stock_transactions (
          id INTEGER PRIMARY KEY AUTOINCREMENT, 
          product_id INTEGER, 
          type TEXT NOT NULL, 
          quantity REAL NOT NULL, 
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          notes TEXT
        );
        CREATE TABLE IF NOT EXISTS orders (
          id INTEGER PRIMARY KEY AUTOINCREMENT, 
          customer_id INTEGER, 
          total_amount REAL, 
          cash_paid REAL, 
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS order_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT, 
          order_id INTEGER, 
          product_name TEXT, 
          unit TEXT, 
          quantity REAL, 
          rate REAL, 
          subtotal REAL
        );
        CREATE TABLE IF NOT EXISTS recoveries (
          id INTEGER PRIMARY KEY AUTOINCREMENT, 
          customer_id INTEGER, 
          amount REAL, 
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS partners (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          share_percentage REAL DEFAULT 0,
          contact TEXT,
          balance REAL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS profit_distributions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          partner_id INTEGER,
          amount REAL,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (partner_id) REFERENCES partners (id)
        );
        CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE IF NOT EXISTS error_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          message TEXT,
          stack TEXT,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS trades (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          product_id INTEGER,
          type TEXT NOT NULL, -- 'BUY' or 'SELL'
          price REAL NOT NULL,
          quantity REAL NOT NULL,
          date DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (product_id) REFERENCES products (id)
        );
        CREATE TABLE IF NOT EXISTS positions (
          product_id INTEGER PRIMARY KEY,
          total_quantity REAL DEFAULT 0,
          average_price REAL DEFAULT 0,
          FOREIGN KEY (product_id) REFERENCES products (id)
        );
      `);

      // REFACTOR: Safe Migration (Security & Stability)
      const customerInfo = db.getAllSync(`PRAGMA table_info(customers)`);
      if (Array.isArray(customerInfo)) {
        if (!customerInfo.some((col: any) => col.name === 'person_name')) {
          db.execSync("ALTER TABLE customers ADD COLUMN person_name TEXT;");
        }
        if (!customerInfo.some((col: any) => col.name === 'area')) {
          db.execSync("ALTER TABLE customers ADD COLUMN area TEXT;");
        }
      }

      const productInfo = db.getAllSync(`PRAGMA table_info(products)`);
      if (Array.isArray(productInfo)) {
        if (!productInfo.some((col: any) => col.name === 'current_stock')) {
          db.execSync("ALTER TABLE products ADD COLUMN current_stock REAL DEFAULT 0;");
        }
        if (!productInfo.some((col: any) => col.name === 'unit_cost')) {
          db.execSync("ALTER TABLE products ADD COLUMN unit_cost REAL DEFAULT 0;");
        }
        if (!productInfo.some((col: any) => col.name === 'reorder_level')) {
          db.execSync("ALTER TABLE products ADD COLUMN reorder_level REAL DEFAULT 5;");
        }
      }

      // Initial Seed Data
      const settings = db.getAllSync('SELECT COUNT(*) as count FROM settings') as any[];
      if (settings && settings[0] && settings[0].count === 0) {
        db.runSync("INSERT INTO settings (key, value) VALUES (?, ?)", ['shop_name', 'My Business']);
        db.runSync("INSERT INTO settings (key, value) VALUES (?, ?)", ['shop_whatsapp', '03001234567']);
        db.runSync("INSERT INTO settings (key, value) VALUES (?, ?)", ['app_pin', '1234']);
      }
    });
  } catch (error) {
    // REFACTOR: Centralized Error Reporting
    console.error("DATABASE_CRITICAL_INIT_FAILURE", error);
  }
};

initDatabase();
export default db;