import "next-auth";
import "next-auth/jwt";
import { DefaultSession } from "next-auth"; // Import DefaultSession
import { UserRole } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      householdId?: string; // householdId bisa null setelah perubahan schema
    } & DefaultSession["user"]; // Extends DefaultSession User properties
  }

  interface User {
    id: string;
    role: UserRole;
    householdId?: string; // householdId bisa null
    // Add other properties here for Credentials Provider if needed, e.g.,
    // password?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: UserRole;
    householdId?: string; // householdId bisa null
  }
}

