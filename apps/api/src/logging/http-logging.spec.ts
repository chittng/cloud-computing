import { Controller, Get, type INestApplication, Post } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { configureHttpLogging } from "./http-logging.ts";

@Controller("probe")
class ProbeController {
  @Post(":id")
  create() {
    return { ok: true };
  }

  @Get("error")
  fail() {
    throw new Error("private-database-details");
  }
}

describe("HTTP logging", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [ProbeController] }).compile();
    app = moduleRef.createNestApplication();
    configureHttpLogging(app);
    await app.init();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it("logs one route template and a server-generated ID without request data", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const response = await request(app.getHttpServer())
      .post("/probe/private-id?value=private-query")
      .set("Authorization", "Bearer private-token")
      .set("X-Request-Id", "private-header")
      .send({ password: "private-password", title: "private-title" })
      .expect(201);
    expect(log).toHaveBeenCalledTimes(1);
    const line = log.mock.calls[0]![0] as string;
    expect(line).not.toContain("private-");
    expect(response.headers["x-request-id"]).toMatch(/^[a-f0-9-]{36}$/);
    expect(JSON.parse(line)).toMatchObject({
      event: "http_request",
      requestId: response.headers["x-request-id"],
      method: "POST",
      route: "/probe/:id",
      statusCode: 201,
      level: "info",
      durationMs: expect.any(Number),
    });
  });

  it("logs malformed JSON and unknown URLs without echoing either input", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await request(app.getHttpServer())
      .post("/probe/1")
      .type("json")
      .send('{"private-body":')
      .expect(400);
    await request(app.getHttpServer()).get("/private-path").expect(404);
    expect(log).toHaveBeenCalledTimes(2);
    const entries = log.mock.calls.map(([line]) => JSON.parse(line as string));
    expect(JSON.stringify(entries)).not.toContain("private-");
    expect(entries[0]).toMatchObject({ statusCode: 400, level: "warn" });
    expect(entries[1]).toMatchObject({ statusCode: 404, level: "warn" });
    expect(entries[0].requestId).not.toBe(entries[1].requestId);
  });

  it("reports unexpected errors without leaking the original exception", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await request(app.getHttpServer()).get("/probe/error").expect(500);
    expect(response.text).not.toContain("private-");
    expect(log).toHaveBeenCalledTimes(1);
    const line = log.mock.calls[0]![0] as string;
    expect(line).not.toContain("private-");
    expect(JSON.parse(line)).toMatchObject({
      requestId: response.headers["x-request-id"],
      statusCode: 500,
      errorType: "Error",
      level: "error",
    });
  });
});
