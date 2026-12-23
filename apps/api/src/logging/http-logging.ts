import { randomUUID } from "node:crypto";
import { STATUS_CODES } from "node:http";
import {
  type ArgumentsHost,
  Catch,
  HttpException,
  type INestApplication,
  InternalServerErrorException,
} from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";
import type { NextFunction, Request, Response } from "express";

// Register before Nest's body parser so malformed requests also get a request ID.
export function configureHttpLogging(app: INestApplication): void {
  app.use(logRequest);
  app.useGlobalFilters(new HttpErrorFilter(app.getHttpAdapter()));
}

function logRequest(req: Request, res: Response, next: NextFunction): void {
  const start = performance.now();
  const requestId = randomUUID();
  res.setHeader("X-Request-Id", requestId);

  // close fires once, both for a completed response and for a client disconnect.
  res.once("close", () => {
    const aborted = !res.writableFinished;
    const statusCode = res.statusCode;
    const level = statusCode >= 500 ? "error" : aborted || statusCode >= 400 ? "warn" : "info";
    // Only use a route template registered by the server. URLs may carry private data.
    const route: unknown = req.route?.path;
    const line = JSON.stringify({
      timestamp: new Date().toISOString(),
      event: "http_request",
      level,
      requestId,
      method: req.method,
      route: typeof route === "string" ? route : statusCode >= 400 ? "unmatched" : "static",
      statusCode: aborted ? null : statusCode,
      durationMs: Math.round(performance.now() - start),
      errorType: aborted ? "ClientDisconnected" : res.locals.errorType,
    });
    if (level === "error") console.error(line);
    else console.log(line);
  });
  next();
}

@Catch()
class HttpErrorFilter extends BaseExceptionFilter<unknown> {
  override catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    response.locals.errorType = error instanceof Error ? error.constructor.name : "UnknownError";

    if (error instanceof HttpException) return super.catch(error, host);

    // Do not pass raw exceptions to the default logger: database errors may contain SQL parameters.
    if (this.isHttpError(error) && error.statusCode >= 400 && error.statusCode < 500) {
      const status = error.statusCode;
      return super.catch(new HttpException(STATUS_CODES[status] ?? "Bad Request", status), host);
    }
    super.catch(new InternalServerErrorException(), host);
  }
}
