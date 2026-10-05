// backend/middleware/requireAuth.ts
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

interface JwtPayload {
  id: string;
  role?: string;
  iat?: number;
  exp?: number;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (!authHeader || typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Missing or invalid Authorization header" });
    }

    const token = authHeader.split(" ")[1];
    if (!token) return res.status(401).json({ message: "Missing token" });

    const secret = process.env.JWT_SECRET;
    if (!secret) return res.status(500).json({ message: "Server misconfiguration: JWT secret missing" });

    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, secret) as JwtPayload;
    } catch (err) {
      return res.status(401).json({ message: "Invalid or expired token" });
    }

    // Attach minimal user info to req for downstream middleware/handlers
    (req as any).user = { id: payload.id, role: payload.role };

    next();
  } catch (err) {
    console.error("requireAuth error:", err);
    res.status(500).json({ message: "Authentication error" });
  }
}
