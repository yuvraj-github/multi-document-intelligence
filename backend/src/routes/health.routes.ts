import { Router } from "express";
import { prisma } from "../config/database";

const router = Router();

router.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Document Intelligence API is running!"
  });
});

router.get("/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    return res.status(200).json({
      success: true,
      message: "Database connection is healthy"
    });
  } catch (error: unknown) {
    console.error("Database health check failed:", error);

    return res.status(503).json({
      success: false,
      message: "Database connection is unhealthy"
    });
  }
});

export default router;
