import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError, type ZodType, type z } from "zod";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import {
  AppError,
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from "@/lib/http/errors";
import { serialize } from "@/lib/http/serialize";
import type { PermissionKey } from "@/lib/permissions";

export interface RouteContext<P = Record<string, string>> {
  request: Request;
  params: P;
  user: SessionUser;
  searchParams: URLSearchParams;
  can: (permission: PermissionKey) => boolean;
  assert: (permission: PermissionKey) => void;
}

export interface PublicRouteContext<P = Record<string, string>> {
  request: Request;
  params: P;
  searchParams: URLSearchParams;
}

type NextRouteArgs<P> = { params: Promise<P> };

export function apiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "The submitted data is invalid.",
        code: "validation_error",
        details: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 422 },
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      { error: error.message, code: error.code, details: error.details ?? undefined },
      { status: error.status },
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = (error.meta?.target as string[] | undefined)?.join(", ");
      return NextResponse.json(
        {
          error: target
            ? `A record with that ${target} already exists.`
            : "A record with those details already exists.",
          code: "conflict",
        },
        { status: 409 },
      );
    }
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "Record not found.", code: "not_found" },
        { status: 404 },
      );
    }
    if (error.code === "P2003") {
      return NextResponse.json(
        {
          error: "This record is referenced elsewhere and cannot be removed.",
          code: "conflict",
        },
        { status: 409 },
      );
    }
  }

  console.error("[api]", error);
  return NextResponse.json(
    { error: "Something went wrong. Please try again.", code: "internal_error" },
    { status: 500 },
  );
}

export function json(data: unknown, init?: ResponseInit): NextResponse {
  return NextResponse.json(serialize(data), init);
}

interface HandlerOptions {
  permission?: PermissionKey | PermissionKey[];
}

export function route<P = Record<string, string>>(
  options: HandlerOptions,
  handler: (ctx: RouteContext<P>) => Promise<NextResponse | unknown>,
) {
  return async (request: Request, args?: NextRouteArgs<P>): Promise<NextResponse> => {
    try {
      const user = await getSessionUser();
      if (!user) throw new UnauthorizedError();

      const granted = new Set(user.permissions);
      const can = (permission: PermissionKey) => granted.has(permission);
      const assert = (permission: PermissionKey) => {
        if (!granted.has(permission)) throw new ForbiddenError();
      };

      const required = options.permission
        ? Array.isArray(options.permission)
          ? options.permission
          : [options.permission]
        : [];
      for (const permission of required) assert(permission);

      const params = args?.params ? await args.params : ({} as P);
      const url = new URL(request.url);

      const result = await handler({
        request,
        params,
        user,
        searchParams: url.searchParams,
        can,
        assert,
      });

      if (result instanceof NextResponse) return result;
      return json(result ?? { ok: true });
    } catch (error) {
      return apiError(error);
    }
  };
}

export function publicRoute<P = Record<string, string>>(
  handler: (ctx: PublicRouteContext<P>) => Promise<NextResponse | unknown>,
) {
  return async (request: Request, args?: NextRouteArgs<P>): Promise<NextResponse> => {
    try {
      const params = args?.params ? await args.params : ({} as P);
      const url = new URL(request.url);
      const result = await handler({ request, params, searchParams: url.searchParams });
      if (result instanceof NextResponse) return result;
      return json(result ?? { ok: true });
    } catch (error) {
      return apiError(error);
    }
  };
}

export async function readBody<S extends ZodType>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
  return schema.parse(raw);
}

export function readQuery<S extends ZodType>(
  searchParams: URLSearchParams,
  schema: S,
): z.infer<S> {
  const entries: Record<string, string | string[]> = {};
  for (const key of new Set(searchParams.keys())) {
    const values = searchParams.getAll(key);
    entries[key] = values.length > 1 ? values : values[0];
  }
  return schema.parse(entries);
}
