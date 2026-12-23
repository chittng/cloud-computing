import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import type { Request } from "express";
import { UsersService } from "../users/users.service.ts";
import type { AuthenticatedRequest, JwtPayload } from "./current-user.decorator.ts";
import { IS_PUBLIC_KEY } from "./public.decorator.ts";

/** Registered globally: every route needs a valid bearer token unless marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request);
    if (!token) throw new UnauthorizedException();

    let payload: JwtPayload & { exp?: number };
    try {
      payload = await this.jwtService.verifyAsync<typeof payload>(token, { algorithms: ["HS256"] });
    } catch {
      throw new UnauthorizedException();
    }
    if (
      !Number.isSafeInteger(payload.sub) ||
      payload.sub <= 0 ||
      typeof payload.email !== "string" ||
      !payload.email ||
      !Number.isFinite(payload.exp) ||
      !(await this.users.exists(payload.sub, payload.email))
    ) {
      throw new UnauthorizedException();
    }
    request.user = { sub: payload.sub, email: payload.email };
    return true;
  }
}

function extractBearerToken(request: Request): string | undefined {
  return /^Bearer +([^\s]+)$/i.exec(request.headers.authorization ?? "")?.[1];
}
