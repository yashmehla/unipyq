import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { connectDB } from './config/db.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

let dbInitPromise = null;
function ensureDB() {
  if (!dbInitPromise) {
    dbInitPromise = connectDB();
  }
  return dbInitPromise;
}

// Ensure DB connection attempt on serverless/API requests
app.use('/api', async (_req, _res, next) => {
  await ensureDB();
  next();
});

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'UNIPYQ',
    comingSoon: true,
    dbConnected: mongoose.connection.readyState === 1,
  });
});

// Serve built React frontend when running locally (Vercel serves client/dist via CDN)
if (!process.env.VERCEL) {
  const clientDistPath = path.resolve(__dirname, '../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  ensureDB().then(() => {
    app.listen(PORT, () => {
      console.log(`[Server] UNIPYQ running on http://localhost:${PORT}`);
    });
  });
}

export default app;
