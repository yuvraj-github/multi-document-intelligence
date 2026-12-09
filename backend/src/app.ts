import express from "express";
import cors from "cors";
import documentRoutes from "./routes/document.routes";
import healthRoutes from "./routes/health.routes";

const app = express();

app.use(cors());
app.use(express.json());
app.use(healthRoutes);
app.use("/api", healthRoutes);
app.use("/api/documents", documentRoutes);

app.use((
  error: unknown,
  _req: express.Request,
  res: express.Response,
  _next: express.NextFunction
) => {
  if (error instanceof Error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
    return;
  }

  res.status(500).json({
    success: false,
    message: "An unexpected server error occurred."
  });
});

export default app;
