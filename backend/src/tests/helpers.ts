import { Role, type PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export async function ensurePerumahan(prisma: PrismaClient, id = 1) {
  const existing = await prisma.perumahan.findUnique({ where: { id } });
  if (existing) return existing;

  return prisma.perumahan.create({
    data: {
      id,
      nama: `Perumahan Test ${id}`,
      alamat: `Alamat Test ${id}`,
      logo: `/uploads/seed/public/logo-test-${id}.png`,
    },
  });
}

export async function seedRolePermissions(prisma: PrismaClient) {
  const rows: {
    role: Role;
    resource: string;
    canCreate: boolean;
    canRead: boolean;
    canUpdate: boolean;
    canDelete: boolean;
  }[] = [
    {
      role: Role.ADMIN,
      resource: "CUSTOMER",
      canCreate: true,
      canRead: true,
      canUpdate: true,
      canDelete: true,
    },
    {
      role: Role.MARKETING,
      resource: "CUSTOMER",
      canCreate: true,
      canRead: true,
      canUpdate: true,
      canDelete: false,
    },
    {
      role: Role.ADMIN,
      resource: "BANK",
      canCreate: true,
      canRead: true,
      canUpdate: true,
      canDelete: true,
    },
    {
      role: Role.MARKETING,
      resource: "BANK",
      canCreate: false,
      canRead: true,
      canUpdate: false,
      canDelete: false,
    },
  ];

  for (const row of rows) {
    await prisma.rolePermission.upsert({
      where: { role_resource: { role: row.role, resource: row.resource } },
      update: row,
      create: row,
    });
  }
}

export function signTestToken(userId: number, role: Role) {
  return jwt.sign({ userId, role }, env.JWT_SECRET);
}
