import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { Tx } from "@/lib/prisma";

export interface AuditInput {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  summary?: string | null;
  metadata?: Record<string, unknown> | null;
}

async function requestMeta(): Promise<{ ip: string | null; userAgent: string | null }> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    return {
      ip: forwarded ? forwarded.split(",")[0].trim() : h.get("x-real-ip"),
      userAgent: h.get("user-agent"),
    };
  } catch {
    return { ip: null, userAgent: null };
  }
}

export async function recordAudit(input: AuditInput, tx?: Tx): Promise<void> {
  const meta = await requestMeta();
  const client = tx ?? prisma;
  try {
    await client.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        summary: input.summary ?? null,
        metadata: (input.metadata ?? undefined) as never,
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });
  } catch (error) {
    // An audit write must never break the operation it is recording.
    console.error("[audit] failed to record", error);
  }
}
