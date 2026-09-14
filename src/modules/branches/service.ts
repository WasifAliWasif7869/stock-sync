import type { Branch } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Tx } from "@/lib/prisma";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { slugify } from "@/lib/slug";
import type { BranchInput, BranchUpdateInput } from "@/modules/branches/schemas";

const DEFAULT_BRANCH_NAME = "Head Office";
const DEFAULT_BRANCH_CODE = "HO";

export interface BranchDto {
  id: string;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  isActive: boolean;
  isDefault: boolean;
  createdAt: string;
}

const toDto = (branch: Branch): BranchDto => ({
  id: branch.id,
  name: branch.name,
  code: branch.code,
  address: branch.address,
  phone: branch.phone,
  email: branch.email,
  isActive: branch.isActive,
  isDefault: branch.isDefault,
  createdAt: branch.createdAt.toISOString(),
});

async function uniqueCode(base: string, ignoreId?: string): Promise<string> {
  const root = slugify(base).replace(/-/g, "").toUpperCase().slice(0, 10) || "BR";
  let candidate = root;
  let suffix = 1;

  while (true) {
    const clash = await prisma.branch.findUnique({
      where: { code: candidate },
      select: { id: true },
    });
    if (!clash || clash.id === ignoreId) return candidate;
    suffix += 1;
    candidate = `${root}-${suffix}`.slice(0, 12);
  }
}

export async function ensureDefaultBranch(): Promise<Branch> {
  const existing = await prisma.branch.findFirst({ where: { isDefault: true } });
  if (existing) return existing;

  return prisma.branch.create({
    data: {
      name: DEFAULT_BRANCH_NAME,
      code: DEFAULT_BRANCH_CODE,
      isDefault: true,
    },
  });
}

export async function defaultBranchId(
  client: Tx | typeof prisma = prisma,
): Promise<string> {
  const existing = await client.branch.findFirst({
    where: { isDefault: true },
    select: { id: true },
  });
  if (existing) return existing.id;

  const created = await client.branch.create({
    data: { name: DEFAULT_BRANCH_NAME, code: DEFAULT_BRANCH_CODE, isDefault: true },
    select: { id: true },
  });
  return created.id;
}

export async function listBranches(includeInactive = true): Promise<BranchDto[]> {
  await ensureDefaultBranch();

  const branches = await prisma.branch.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });

  return branches.map(toDto);
}

export async function createBranch(input: BranchInput): Promise<Branch> {
  await ensureDefaultBranch();

  const clash = await prisma.branch.findUnique({
    where: { name: input.name },
    select: { id: true },
  });
  if (clash) throw new ConflictError("A branch with that name already exists.");

  return prisma.branch.create({
    data: {
      name: input.name,
      code: await uniqueCode(input.code ?? input.name),
      address: input.address,
      phone: input.phone,
      email: input.email,
      isActive: input.isActive,
      isDefault: false,
    },
  });
}

export async function updateBranch(
  id: string,
  input: BranchUpdateInput,
): Promise<Branch> {
  const existing = await prisma.branch.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Branch not found.");

  if (input.name && input.name !== existing.name) {
    const clash = await prisma.branch.findUnique({
      where: { name: input.name },
      select: { id: true },
    });
    if (clash) throw new ConflictError("A branch with that name already exists.");
  }

  if (existing.isDefault && input.isActive === false) {
    throw new ConflictError("The head branch cannot be deactivated.");
  }

  const code =
    input.code !== undefined && input.code !== existing.code
      ? await uniqueCode(input.code ?? existing.name, id)
      : undefined;

  return prisma.branch.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(code ? { code } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function deleteBranch(id: string): Promise<{ deleted: boolean }> {
  const branch = await prisma.branch.findUnique({ where: { id } });
  if (!branch) throw new NotFoundError("Branch not found.");

  if (branch.isDefault) {
    throw new ConflictError(
      "The head branch cannot be deleted. Rename it instead, or make another branch the head first.",
    );
  }

  await prisma.branch.delete({ where: { id } });
  return { deleted: true };
}

export async function makeDefaultBranch(id: string): Promise<Branch> {
  const branch = await prisma.branch.findUnique({ where: { id } });
  if (!branch) throw new NotFoundError("Branch not found.");
  if (branch.isDefault) return branch;

  if (!branch.isActive) {
    throw new ConflictError("Activate the branch before making it the head branch.");
  }

  const [, updated] = await prisma.$transaction([
    prisma.branch.updateMany({
      where: { isDefault: true },
      data: { isDefault: false },
    }),
    prisma.branch.update({ where: { id }, data: { isDefault: true } }),
  ]);

  return updated;
}
