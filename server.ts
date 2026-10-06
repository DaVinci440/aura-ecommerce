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

  app.use(express.json({ limit: '10mb' }));

  app.use("/api/auth", authRouter);
  app.use("/api/users", pendingAccountsRouter);
  app.use("/api/activity", activityRouter);
  app.use("/api/specs", specsRouter);
  app.use("/api/store", storeRouter);
  app.post("/api/sales/register", registerSalesAccount);
  app.post("/api/owner/register", registerOwnerBootstrap);
  app.post("/api/admin/create-account", requireAuth, requireRole('admin'), registerOwnerAccount);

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
      service: "Modest and Stylish by Ohemaaba API", 
      hasGeminiKey: !!process.env.GEMINI_API_KEY 
    });
  });

  // Multi-turn Gemini Chat with optional Google Search Grounding
  app.post("/api/chat", async (req, res) => {
    try {
      const { 
        messages, 
        model = "gemini-3.7-flash", 
        useSearch = true, 
        systemInstruction = DEFAULT_SYSTEM_INSTRUCTION,
        context = {}
      } = req.body;

      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "A valid messages array is required." });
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
      const contents = messages.map(msg => ({
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text: msg.content || "" }]
      }));

      // Configure tools: Google Search grounding
      const tools = useSearch ? [{ googleSearch: {} }] : [];

      const contextualInstruction = `${systemInstruction}

LIVE STORE CONTEXT:
${JSON.stringify(context).slice(0, 30000)}`;

      const response = await ai.models.generateContent({
        model: targetModel,
        contents,
        config: {
          systemInstruction: contextualInstruction,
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
      console.error("Gemini API Error:", error);
      res.status(500).json({
        error: error.message || "Failed to process chat with Gemini AI.",
        details: error.toString()
      });
    }
  });

  // Dedicated Search Grounding API endpoint for Quick Trend Searches & Fabric Knowledge
  app.post("/api/search-grounding", async (req, res) => {
    try {
      const { query, topic = "modest fashion" } = req.body;
      if (!query) {
        return res.status(400).json({ error: "Search query is required." });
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
      console.error("Search Grounding Error:", error);
      res.status(500).json({ error: error.message || "Search grounding failed" });
    }
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const websiteVite = await createViteServer({
      configFile: path.join(process.cwd(), 'website', 'vite.config.ts'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    const vite = await createViteServer({
      server: { middlewareMode: true },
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
