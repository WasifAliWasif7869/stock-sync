import type { Brand } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { uniqueSlug } from "@/lib/slug";
import { storage } from "@/lib/storage";
import type { BrandInput, BrandUpdateInput } from "@/modules/brands/schemas";

export interface BrandDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  isActive: boolean;
  productCount: number;
  createdAt: string;
}

async function ensureSlug(name: string, requested?: string | null, ignoreId?: string) {
  return uniqueSlug(requested?.trim() || name, async (candidate) => {
    const existing = await prisma.brand.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    return Boolean(existing) && existing?.id !== ignoreId;
  });
}

export async function listBrands(includeInactive = true): Promise<BrandDto[]> {
  const brands = await prisma.brand.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  });

  return brands.map((brand) => ({
    id: brand.id,
    name: brand.name,
    slug: brand.slug,
    description: brand.description,
    logoUrl: storage.getUrl(brand.logoKey),
    isActive: brand.isActive,
    productCount: brand._count.products,
    createdAt: brand.createdAt.toISOString(),
  }));
}

export async function createBrand(input: BrandInput): Promise<Brand> {
  return prisma.brand.create({
    data: {
      name: input.name,
      slug: await ensureSlug(input.name, input.slug),
      description: input.description ?? null,
      logoKey: input.logoKey ?? null,
      isActive: input.isActive,
    },
  });
}

export async function updateBrand(id: string, input: BrandUpdateInput): Promise<Brand> {
  const existing = await prisma.brand.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Brand not found.");

  const slug =
    input.slug !== undefined || (input.name && input.name !== existing.name)
      ? await ensureSlug(input.name ?? existing.name, input.slug, id)
      : undefined;

  return prisma.brand.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(slug ? { slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.logoKey !== undefined ? { logoKey: input.logoKey } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function deleteBrand(id: string): Promise<{ deleted: boolean }> {
  const brand = await prisma.brand.findUnique({
    where: { id },
    select: { logoKey: true, _count: { select: { products: true } } },
  });
  if (!brand) throw new NotFoundError("Brand not found.");

  if (brand._count.products > 0) {
    throw new ConflictError(
      "Products are still assigned to this brand. Deactivate it instead.",
    );
  }

  await prisma.brand.delete({ where: { id } });
  if (brand.logoKey) await storage.delete(brand.logoKey).catch(() => undefined);
  return { deleted: true };
}
