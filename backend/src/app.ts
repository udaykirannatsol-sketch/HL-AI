import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { rateLimit } from "express-rate-limit";
import chatRoutes from "./routes/chat.routes.js";
import { corsOptions } from "./config/cors.js";
import errorMiddleware from "./middleware/error.middleware.js";

const app = express();

app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false
  })
);

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Welcome to HL AI Backend",
    version: "1.0.0"
  });
});

app.get("/api/health", (_req, res) => {
  const ollamaUrl = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b";
  void fetch(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(1500) })
    .then(async (response) => {
      const data = response.ok
        ? await response.json() as { models?: Array<{ name?: string }> }
        : undefined;
      const modelAvailable = data?.models?.some((item) => item.name === model) ?? false;

      res.status(200).json({
        success: true,
        status: response.ok && modelAvailable ? "healthy" : "degraded",
        service: "HL AI Backend",
        ollama: {
          status: response.ok ? "available" : "unavailable",
          model,
          modelAvailable
        }
      });
    })
    .catch(() => {
      res.status(200).json({
        success: true,
        status: "degraded",
        service: "HL AI Backend",
        ollama: {
          status: "unavailable",
          model,
          modelAvailable: false
        }
      });
    });
});

app.use("/api/chat", chatRoutes);
app.use(errorMiddleware);

export default app;
