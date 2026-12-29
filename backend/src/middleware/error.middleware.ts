import type { ErrorRequestHandler } from "express";

const errorMiddleware: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const status = typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status <= 599
    ? error.status
    : 500;
  const message = status < 500 && error instanceof Error
    ? error.message
    : "Internal server error.";

  console.error(`HL AI API error (${req.method} ${req.originalUrl}):`, error);
  res.status(status).json({ success: false, message });
};

export default errorMiddleware;