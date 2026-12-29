import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../../src/app.js";

describe("API error responses", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns JSON for malformed request bodies", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(app)
      .post("/api/chat")
      .set("Content-Type", "application/json")
      .send('{"message":');

    expect(response.status).toBe(400);
    expect(response.headers["content-type"]).toMatch(/application\/json/);
    expect(response.body).toEqual({
      success: false,
      message: expect.any(String)
    });
  });
});
