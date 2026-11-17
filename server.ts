import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { authRouter, pendingAccountsRouter, registerSalesAccount, registerOwnerAccount, registerOwnerBootstrap, requireAuth, requireAnyRole, requireRole } from "./backend/auth/auth";
import { activityRouter } from "./backend/activity/activity";
import { specsRouter } from "./backend/specs/specs";
import { getSupabaseClient } from "./backend/supabase";
import { storeRouter } from "./backend/store/store";
import { accountCreationRateLimit, aiDailyBudgetLimit, aiRateLimit, apiRateLimit, corsForTrustedOrigins, sameOriginForWrites, secureResponseHeaders, validateRuntimeEnvironment } from "./backend/security";

dotenv.config();

let aiClient: GoogleGenAI | null = null;
function getAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not configured");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

const DEFAULT_SYSTEM_INSTRUCTION = `You are Ohemaaba Assistant, the customer-facing AI assistant for Modest and Stylish by Ohemaaba in Ghana.

You are a practical shopping and support assistant, not just a fashion chatbot.
You can:
1. Recommend products from the supplied live catalog context and never invent product names, prices, stock, sizes, or colors.
2. Help customers choose modest outfits for work, church, weddings, travel, casual events, and formal occasions.
3. Compare available products and suggest combinations based on budget, color, size, and occasion.
4. Answer store questions and basic garment-care questions.
5. Use the supplied customer order context to explain an order's current status. Never reveal another customer's order or private information.
6. When Google Search grounding is enabled, use it for current fashion trends or time-sensitive information.
7. Be concise, friendly, and useful. If the catalog context does not contain the requested item, say so rather than hallucinating.

For product recommendations, mention the product name, price in Ghana Cedis, available stock when useful, and why it fits the request. If a request needs a human staff member or an action you cannot perform, explain the limitation clearly.`;


async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  if (process.env.NODE_ENV && !['development','production','test'].includes(process.env.NODE_ENV)) {
    throw new Error('NODE_ENV must be set to development, test, or production');
  }
  if (!process.env.NODE_ENV && process.env.APP_URL && !process.env.APP_URL.startsWith('MY_')) {
    try {
      const deployHost = new URL(process.env.APP_URL).hostname;
      if (!['localhost','127.0.0.1'].includes(deployHost)) throw new Error('Set NODE_ENV=production before exposing this server publicly');
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Set NODE_ENV')) throw error;
    }
  }
  const production = process.env.NODE_ENV === 'production';
  validateRuntimeEnvironment(production);
  app.set('trust proxy', production ? 1 : false);
  app.use(secureResponseHeaders(production));
  if (production) {
    app.use((req, res, next) => {
      if (req.secure) return next();
      const publicUrl = new URL(req.originalUrl, process.env.APP_URL);
      return res.redirect(308, publicUrl.toString());
    });
  }

  app.use('/api', apiRateLimit, corsForTrustedOrigins, sameOriginForWrites);
  app.use(express.json({ limit: '4mb', verify: (req, _res, buffer) => { (req as any).rawBody = Buffer.from(buffer); } }));

  app.use("/api/auth", authRouter);
  app.use("/api/users", pendingAccountsRouter);
  app.use("/api/activity", activityRouter);
  app.use("/api/specs", specsRouter);
  app.use("/api/store", storeRouter);
  app.post("/api/sales/register", accountCreationRateLimit, registerSalesAccount);
  app.post("/api/owner/register", accountCreationRateLimit, registerOwnerBootstrap);
  app.post("/api/admin/create-account", accountCreationRateLimit, requireAuth, requireAnyRole('admin', 'owner'), registerOwnerAccount);

  // System health and operational telemetry. Technical monitoring is system-admin only.
  app.get("/api/admin/system/health", requireAuth, requireAnyRole('admin'), async (_req, res) => {
    try {
      const dbStarted = performance.now();
      const supabase = getSupabaseClient();
      const [users, activities, pendingUsers, lastActivityResult] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('activities').select('id', { count: 'exact', head: true }),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'pending').eq('status', 'awaiting_approval'),
        supabase.from('activities').select('user,role,action,timestamp').order('timestamp', { ascending: false }).limit(1).maybeSingle(),
      ]);
      const databaseError = users.error || activities.error || pendingUsers.error || lastActivityResult.error;
      if (databaseError) throw databaseError;
      const lastActivity = lastActivityResult.data;
      const memory = process.memoryUsage();
      return res.json({
        status: 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version,
        memoryUsedMb: Math.round(memory.rss / 1024 / 1024),
        memoryTotalMb: Math.round(memory.heapTotal / 1024 / 1024),
        database: 'connected',
        databaseLatencyMs: Math.round(performance.now() - dbStarted),
        userCount: users.count ?? 0,
        activityCount: activities.count ?? 0,
        pendingAccountCount: pendingUsers.count ?? 0,
        lastActivity: lastActivity ? {
          user: lastActivity.user,
          role: lastActivity.role,
          action: lastActivity.action,
          timestamp: lastActivity.timestamp,
        } : null,
        aiConfigured: Boolean(process.env.GEMINI_API_KEY),
        checkedAt: new Date().toISOString(),
      });
    } catch {
      return res.status(503).json({ error: 'System health service is unavailable' });
    }
  });

  // Health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ 
      status: "ok", 
      service: "Modest and Stylish by Ohemaaba API"
    });
  });

  // Multi-turn Gemini Chat with optional Google Search Grounding
  app.post("/api/chat", aiRateLimit, aiDailyBudgetLimit, async (req, res) => {
    try {
      const { messages, model = "gemini-3.7-flash", useSearch = true, context = {} } = req.body || {};

      if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20
        || messages.some((msg: any) => !msg || !['user','model'].includes(msg.role) || typeof msg.content !== 'string' || msg.content.length > 3000)
        || typeof useSearch !== 'boolean') {
        return res.status(400).json({ error: "A valid conversation with at most 20 messages is required." });
      }

      // Check if API key exists
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: "GEMINI_API_KEY is not configured.",
          fallbackReply: "Hello! I am Ohemaaba AI, your personal modest fashion stylist. The server's Gemini API key is currently being initialized. Please make sure GEMINI_API_KEY is attached in Settings > Secrets."
        });
      }

      const ai = getAIClient();

      // Normalize valid model
      let targetModel = model;
      const validModels = ["gemini-3.7-flash", "gemini-3.1-flash-lite", "gemini-3.1-pro-preview"];
      if (!validModels.includes(targetModel)) {
        targetModel = "gemini-3.7-flash";
      }

      // Format conversation turns for @google/genai
      const contents = messages.slice(-12).map((msg: {role:string;content:string}) => ({
        role: msg.role,
        parts: [{ text: msg.content }]
      }));

      // Configure tools: Google Search grounding
      const tools = useSearch ? [{ googleSearch: {} }] : [];

      const serializedContext = JSON.stringify(context);
      if (serializedContext.length > 20_000) return res.status(400).json({ error: 'Chat context is too large.' });
      const contextualInstruction = `${DEFAULT_SYSTEM_INSTRUCTION}

LIVE STORE CONTEXT:
${serializedContext}`;

      const response = await ai.models.generateContent({
        model: targetModel,
        contents,
        config: {
          systemInstruction: contextualInstruction,
          maxOutputTokens: 1200,
          ...(tools.length > 0 ? { tools } : {})
        }
      });

      const replyText = response.text || "I apologize, but I could not generate a response. Please ask again.";

      // Extract Grounding metadata & search sources if available
      const groundingMetadata = response.candidates?.[0]?.groundingMetadata;
      const groundingChunks = groundingMetadata?.groundingChunks || [];
      const sources = groundingChunks
        .filter((chunk: any) => chunk.web && chunk.web.uri)
        .map((chunk: any) => ({
          title: chunk.web.title || chunk.web.uri,
          uri: chunk.web.uri
        }));

      // Deduplicate sources by URI
      const uniqueSources = Array.from(
        new Map(sources.map((s: any) => [s.uri, s])).values()
      );

      res.json({
        reply: replyText,
        model: targetModel,
        sources: uniqueSources,
        searchUsed: useSearch && uniqueSources.length > 0
      });
    } catch (error: any) {
      console.error("Gemini API request failed:", error);
      res.status(503).json({ error: "The stylist service is temporarily unavailable." });
    }
  });

  // Dedicated Search Grounding API endpoint for Quick Trend Searches & Fabric Knowledge
  app.post("/api/search-grounding", aiRateLimit, aiDailyBudgetLimit, async (req, res) => {
    try {
      const { query, topic = "modest fashion" } = req.body || {};
      if (typeof query !== 'string' || !query.trim() || query.length > 1000 || typeof topic !== 'string' || topic.length > 100) {
        return res.status(400).json({ error: "A valid search query and topic are required." });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: "GEMINI_API_KEY is not configured.",
        });
      }

      const ai = getAIClient();
      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: `Provide an authoritative, up-to-date fashion report for the following question about ${topic}: "${query}". Include practical styling tips, fabric advice, and color palette suggestions formatted with clean headings and bullets.`,
        config: {
          tools: [{ googleSearch: {} }],
          maxOutputTokens: 1200,
          systemInstruction: "You are a senior fashion trend forecaster and modest style director."
        }
      });

      const replyText = response.text || "";
      const groundingMetadata = response.candidates?.[0]?.groundingMetadata;
      const groundingChunks = groundingMetadata?.groundingChunks || [];
      const sources = groundingChunks
        .filter((chunk: any) => chunk.web && chunk.web.uri)
        .map((chunk: any) => ({
          title: chunk.web.title || chunk.web.uri,
          uri: chunk.web.uri
        }));

      const uniqueSources = Array.from(
        new Map(sources.map((s: any) => [s.uri, s])).values()
      );

      res.json({
        result: replyText,
        sources: uniqueSources
      });
    } catch (error: any) {
      console.error("Search grounding request failed:", error);
      res.status(503).json({ error: "Search is temporarily unavailable." });
    }
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const websiteVite = await createViteServer({
      configFile: path.join(process.cwd(), 'website', 'vite.config.ts'),
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { port: 24678 },
      },
      appType: 'spa',
    });
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { port: 24679 },
      },
      appType: "spa",
    });
    // The customer site owns /shop; mount it before the staff dashboard's SPA fallback.
    app.use(websiteVite.middlewares);
    app.use(vite.middlewares);
  } else {
    const websiteDistPath = path.join(process.cwd(), 'website', 'dist');
    app.use('/shop', express.static(websiteDistPath));
    app.get(['/shop', '/shop/*'], (_req, res) => {
      res.sendFile(path.join(websiteDistPath, 'index.html'));
    });
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Modest & Stylish server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
