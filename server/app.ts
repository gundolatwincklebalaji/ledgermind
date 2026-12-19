import express, { type Express } from 'express';
import { MongoClient } from 'mongodb';

export interface CreateApiAppOptions {
  seedDemo?: boolean;
}

type DemoInvoice = {
  invoice_no: string;
  vendor: string;
  date: string;
  amount: number;
  risk_score: number;
  verdict: string;
  status: string;
};

const demoInvoices: DemoInvoice[] = [
  { invoice_no: 'INV-3001', vendor: 'ABC Tech', date: '2026-12-12', amount: 125000, risk_score: 12, verdict: 'Clean', status: 'Approved' },
  { invoice_no: 'INV-2001', vendor: 'ABC Tech', date: '2026-12-14', amount: 189500, risk_score: 86, verdict: 'Suspicious', status: 'Hold' },
  { invoice_no: 'INV-2002', vendor: 'Northstar Supplies', date: '2026-12-15', amount: 84000, risk_score: 72, verdict: 'Same price again', status: 'Review' },
  { invoice_no: 'INV-1003', vendor: 'Blue Harbor Ltd', date: '2026-12-16', amount: 210000, risk_score: 64, verdict: 'Duplicate', status: 'Review' },
];

let mongoClient: MongoClient | undefined;

function mongoSettings() {
  const uri = process.env.MONGODB_URI?.trim();
  const dbName = process.env.MONGODB_DB?.trim() || 'ledgermind';
  const placeholder = !uri || uri.includes('<username>') || uri.includes('<password>');
  return { uri, dbName, placeholder };
}

async function getDatabase() {
  const { uri, dbName, placeholder } = mongoSettings();
  if (placeholder) throw new Error('MONGODB_URI is not configured');
  mongoClient ||= new MongoClient(uri!, { serverSelectionTimeoutMS: 5000 });
  await mongoClient.connect();
  return mongoClient.db(dbName);
}

export function createApiApp(_options: CreateApiAppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  const allowedOrigins = (process.env.CORS_ORIGINS || process.env.APP_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    const mongo = mongoSettings();
    res.json({
      ok: true,
      database: mongo.placeholder ? 'demo' : 'mongodb',
      mongo_configured: !mongo.placeholder,
      gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      firebase_configured: Boolean(process.env.FIREBASE_PROJECT_ID?.trim()),
    });
  });

  app.get('/api/db-health', async (_req, res) => {
    try {
      const db = await getDatabase();
      await db.command({ ping: 1 });
      res.json({ ok: true, database: mongoSettings().dbName });
    } catch (error) {
      res.status(503).json({
        ok: false,
        error: error instanceof Error ? error.message : 'MongoDB connection failed',
        configured: !mongoSettings().placeholder,
      });
    }
  });

  app.get('/api/invoices', async (_req, res) => {
    try {
      const db = await getDatabase();
      const invoices = await db.collection('invoices')
        .find({}, { projection: { _id: 0 } })
        .sort({ date: -1 })
        .limit(100)
        .toArray();
      res.json({ invoices: invoices.length ? invoices : demoInvoices, source: 'mongodb' });
    } catch (error) {
      res.json({
        invoices: demoInvoices,
        source: 'demo',
        warning: error instanceof Error ? error.message : 'MongoDB unavailable',
      });
    }
  });

  app.post('/api/reset-demo', (_req, res) => {
    res.json({ ok: true, invoices: demoInvoices });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  return app;
}
