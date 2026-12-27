import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { orchestrateCivicReport } from './server/agents/orchestrator.ts';
import { runCivicIntelligenceAgent } from './server/agents/specializedAgents.ts';
import { GEMINI_MODEL, isGeminiConfigured } from './server/geminiClient.ts';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

// Rate limiter for AI endpoints
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a minute before retrying.' },
});

const orchestrateSchema = z.object({
  reportId: z.string().min(2).max(64).regex(/^[a-zA-Z0-9_-]+$/),
  title: z.string().min(3).max(140),
  description: z.string().min(10).max(2000),
  category: z.enum([
    'road_damage',
    'garbage_overflow',
    'water_leakage',
    'broken_streetlights',
    'drainage_problems',
    'public_safety_hazards',
    'infrastructure_damage',
    'other',
  ]),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: z.string().min(2).max(240),
  createdAt: z.string().optional(),
  imageBase64: z.string().max(5_000_000).optional(),
  imageMimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(),
  existingReports: z
    .array(
      z.object({
        reportId: z.string().max(64),
        title: z.string().max(160),
        description: z.string().max(2000),
        category: z.string().max(60),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        createdAt: z.string().max(64),
      })
    )
    .max(60)
    .default([]),
});

const assistantSchema = z.object({
  question: z.string().min(2).max(500),
  dataContextLabel: z.string().max(120).default('Authorized Database Records'),
  incidentsSummary: z
    .array(
      z.object({
        incidentId: z.string().max(64),
        title: z.string().max(160),
        category: z.string().max(60),
        priority: z.string().max(32),
        priorityScore: z.number().min(0).max(100),
        status: z.string().max(40),
        areaName: z.string().max(120),
        assignedDepartment: z.string().max(120),
        reportCount: z.number().min(0).max(10000),
      })
    )
    .max(80),
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    model: GEMINI_MODEL,
  });
});

// Rate limiter for keyless OpenStreetMap Nominatim geocoding proxy
const geocodeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 45,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many location lookups. Please pause briefly.' },
});

const geocodeSearchQuerySchema = z.object({
  q: z.string().trim().min(3).max(200),
});

const geocodeReverseQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

app.get('/api/geocode/search', geocodeLimiter, async (req, res) => {
  const parsed = geocodeSearchQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide at least 3 characters for address search.' });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', '5');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('q', parsed.data.q);

    const upstream = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'CIVICFLOW-AI/1.0 (civic-infrastructure-reporting)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!upstream.ok) {
      res.status(502).json({ error: 'Geocoding service temporarily unavailable.' });
      return;
    }

    const raw = (await upstream.json()) as Array<{
      display_name?: string;
      lat?: string;
      lon?: string;
      type?: string;
    }>;

    const results = (Array.isArray(raw) ? raw : [])
      .map((item) => ({
        displayName: String(item.display_name || '').slice(0, 240),
        lat: Number(item.lat),
        lng: Number(item.lon),
        type: String(item.type || 'location'),
      }))
      .filter((r) => r.displayName && Number.isFinite(r.lat) && Number.isFinite(r.lng));

    res.json({ results });
  } catch (err) {
    console.error('Geocode search error:', err);
    res.status(502).json({ error: 'Unable to look up that address right now.' });
  } finally {
    clearTimeout(timer);
  }
});

app.get('/api/geocode/reverse', geocodeLimiter, async (req, res) => {
  const parsed = geocodeReverseQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coordinates.' });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('zoom', '18');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('lat', String(parsed.data.lat));
    url.searchParams.set('lon', String(parsed.data.lng));

    const upstream = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'CIVICFLOW-AI/1.0 (civic-infrastructure-reporting)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!upstream.ok) {
      res.status(502).json({ error: 'Reverse geocoding unavailable.' });
      return;
    }

    const data = (await upstream.json()) as { display_name?: string };
    res.json({ displayName: String(data.display_name || '').slice(0, 240) });
  } catch (err) {
    console.error('Geocode reverse error:', err);
    res.status(502).json({ error: 'Unable to resolve street address.' });
  } finally {
    clearTimeout(timer);
  }
});

app.post('/api/agents/orchestrate', aiLimiter, async (req, res) => {
  const parsed = orchestrateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid report payload.',
      details: parsed.error.issues.map((i) => i.message),
    });
    return;
  }

  try {
    const result = await orchestrateCivicReport(parsed.data);
    res.json(result);
  } catch (err) {
    console.error('Orchestration failure:', err);
    res.status(502).json({
      mode: 'unconfigured',
      error: err instanceof Error ? err.message : 'Orchestration failed unexpectedly.',
    });
  }
});

app.post('/api/agents/assistant', aiLimiter, async (req, res) => {
  const parsed = assistantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid assistant query payload.',
      details: parsed.error.issues.map((i) => i.message),
    });
    return;
  }

  try {
    const result = await runCivicIntelligenceAgent(parsed.data);
    if (result.mode === 'unconfigured') {
      res.status(503).json(result);
      return;
    }
    if (result.error) {
      res.status(502).json(result);
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('Assistant failure:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Assistant request failed.',
    });
  }
});

async function start() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CIVICFLOW AI server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
