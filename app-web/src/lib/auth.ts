import { getServerSession } from "next-auth/next";
import { authOptions } from "../app/api/auth/[...nextauth]/route";
import { UserRole } from "@prisma/client";
import { prisma } from "./prisma";
import type { Session } from "next-auth";
import { NextResponse } from "next/server";

// This is the user type that will be available in the session
// It includes properties from the default session user, plus our custom ones
export type AuthenticatedUser = Session["user"] & {
  id: string;
  role: UserRole;
  householdId: string;
};

// This function retrieves the current user from the session, returning our extended user type
export async function getCurrentUser(): Promise<AuthenticatedUser | undefined> {
  const session = await getServerSession(authOptions);

  if (session?.user?.id && session.user.role) {
    return session.user as AuthenticatedUser;
  }
  return undefined;
}

// Utility function to handle errors consistently across API routes
function handleAuthError(error: unknown): NextResponse {
  const message = (error instanceof Error) ? error.message : "An unknown error occurred.";
  let status = 500;

  if (message.includes("Unauthorized")) {
    status = 401;
  } else if (message.includes("Forbidden")) {
    status = 403;
  }

  return NextResponse.json({ message: status === 500 ? "An internal server error occurred." : message, error: message }, { status });
}

const hasAdminAccess = (role: UserRole) => role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN;

// These functions will now throw an error on failure, which should be caught by a try/catch block in the API route.

export async function requireAuth(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Unauthorized: Authentication required.");
  }
  return user;
}

export async function requireHouseholdAccess(): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (!user.householdId) {
    throw new Error("Forbidden: User is not assigned to a household.");
  }
  const household = await prisma.household.findUnique({
    where: { id: user.householdId },
  });
  if (!household) {
    throw new Error("Forbidden: Associated household not found.");
  }
  return user;
}

// Role check dengan hierarki:
// - SUPER_ADMIN dapat mengakses semua resource ADMIN & MEMBER.
// - User biasa (ADMIN/MEMBER) hanya dapat mengakses role yang sama persis.
export async function requireRole(requiredRole: UserRole): Promise<AuthenticatedUser> {
  const user = await requireAuth();

  if (user.role === UserRole.SUPER_ADMIN) {
    // SUPER_ADMIN lolos semua pengecekan role (hierarki tertinggi)
    return user;
  }

  if (user.role !== requiredRole) {
    throw new Error(`Forbidden: You need ${requiredRole} role to access this resource.`);
  }

  if (!user.householdId) {
    throw new Error("Forbidden: User is not assigned to a household.");
  }
  const household = await prisma.household.findUnique({
    where: { id: user.householdId },
  });
  if (!household) {
    throw new Error("Forbidden: Associated household not found.");
  }

  return user;
}

export { handleAuthError, hasAdminAccess };