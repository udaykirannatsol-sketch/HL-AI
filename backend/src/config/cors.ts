import type { CorsOptions } from "cors";

const allowedOrigins = process.env.CORS_ORIGINS === undefined
  ? ["http://localhost:5173", "http://127.0.0.1:5173"]
  : process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean);

export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error("Origin is not allowed by CORS."));
  }
};