import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.ts";
import type { Environment } from "./config/environment.ts";
import { configureHttpLogging } from "./logging/http-logging.ts";

const app = await NestFactory.create(AppModule);
configureHttpLogging(app);
app.enableShutdownHooks();
await app.listen(app.get(ConfigService<Environment, true>).get("PORT", { infer: true }));
