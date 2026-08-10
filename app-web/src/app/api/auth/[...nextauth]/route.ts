import { cookies } from "next/headers";
import NextAuth, { NextAuthOptions } from "next-auth";
import type { OAuthConfig } from "next-auth/providers";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import type { JWT } from "next-auth/jwt";
import { prisma } from "../../../../lib/prisma";
import { UserRole } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import { SERVER_INSTANCE_ID } from "../../../../lib/serverInstance";
import { ensureDefaultCategories } from "../../../../lib/categories/seed";

const generateInviteCode = () => "KH-" + Math.random().toString(36).substring(2, 7).toUpperCase();

async function findHouseholdByInviteCode(inviteCode: string) {
  const cleanedCode = inviteCode.trim().toUpperCase();
  const codeWithPrefix = cleanedCode.startsWith("KH-") ? cleanedCode : `KH-${cleanedCode}`;
  return prisma.household.findFirst({
    where: {
      OR: [
        { inviteCode: { equals: cleanedCode, mode: "insensitive" } },
        { inviteCode: { equals: codeWithPrefix, mode: "insensitive" } },
      ],
      deletedAt: null,
    },
  });
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
    maxAge: 20 * 60 * 60,
  },
  jwt: {
    maxAge: 20 * 60 * 60,
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          // Mendefinisikan endpoint Google secara statis agar tidak perlu
          // melakukan HTTP request ke wellKnown (Issuer.discover()) saat signin
          // dimulai — ini yang menyebabkan AggregateError pada Node.js v18+
          {
            ...GoogleProvider({
              clientId: process.env.GOOGLE_CLIENT_ID!,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
              httpOptions: { timeout: 10000 },
            }),
            wellKnown: undefined,
            issuer: "https://accounts.google.com",
            authorization: {
              url: "https://accounts.google.com/o/oauth2/v2/auth",
              params: { scope: "openid email profile" },
            },
            token: "https://oauth2.googleapis.com/token",
            userinfo: "https://openidconnect.googleapis.com/v1/userinfo",
            jwks_endpoint: "https://www.googleapis.com/oauth2/v3/certs",
          } as OAuthConfig<{ sub: string; name: string; email: string; picture: string }>,
        ]
      : []),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "user@example.com" },
        password: { label: "Password", type: "password" },
        isRegister: { label: "Is Register", type: "text", required: false },
        name: { label: "Name", type: "text", required: false },
        registerRole: { label: "Register Role", type: "text", required: false },
        inviteCode: { label: "Household Invite Code", type: "text", required: false },
        householdName: { label: "Household Name", type: "text", required: false },
      },
      async authorize(credentials): Promise<any> {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email dan password wajib diisi.");
        }

        const email = credentials.email.trim();
        const password = credentials.password;
        const isRegister = credentials.isRegister === "true";
        const name = credentials.name && credentials.name !== "undefined" ? credentials.name.trim() : undefined;
        const inviteCode = credentials.inviteCode && credentials.inviteCode !== "undefined" ? credentials.inviteCode.trim() : undefined;
        const householdName = credentials.householdName && credentials.householdName !== "undefined" ? credentials.householdName.trim() : undefined;
        const registerRole = credentials.registerRole && credentials.registerRole !== "undefined" ? credentials.registerRole.trim() : undefined;

        const existingUser = await prisma.user.findUnique({
          where: { email },
        });

        if (isRegister) {
          // --- Pendaftaran Baru ---
          if (existingUser) {
            throw new Error("EMAIL_EXISTS: Email ini sudah terdaftar. Silakan langsung masuk atau gunakan email lain.");
          }
          if (!name) {
            throw new Error("NAME_REQUIRED: Nama wajib diisi untuk pendaftaran.");
          }

          let newHouseholdId: string;
          let newUserRole: UserRole;

          if (registerRole === "MEMBER") {
            if (!inviteCode) {
              throw new Error("KODE_REQUIRED: Kode undangan keluarga wajib diisi untuk pendaftaran Anggota (Member).");
            }
            const existingHousehold = await findHouseholdByInviteCode(inviteCode);
            if (!existingHousehold) {
              throw new Error("KODE_INVALID: Kode undangan keluarga tidak ditemukan. Periksa kembali kode Anda.");
            }
            newHouseholdId = existingHousehold.id;
            newUserRole = UserRole.MEMBER;
          } else {
            // registerRole === "ADMIN" (default)
            const newHousehold = await prisma.household.create({
              data: {
                name: householdName || `Keluarga ${name}`,
                currency: "IDR",
                inviteCode: generateInviteCode(),
              },
            });
            newHouseholdId = newHousehold.id;
            newUserRole = UserRole.ADMIN;
            // Isi kategori default untuk keluarga baru
            await ensureDefaultCategories(newHouseholdId);
          }

          const hashedPassword = await bcrypt.hash(password, 10);
          const newUser = await prisma.user.create({
            data: {
              email,
              name,
              password: hashedPassword,
              role: newUserRole,
              householdId: newHouseholdId,
            },
          });

          return {
            id: newUser.id,
            email: newUser.email,
            name: newUser.name,
            image: newUser.image,
            role: newUser.role,
            householdId: newUser.householdId!,
          };
        } else {
          // --- Proses Login ---
          if (!existingUser) {
            throw new Error("EMAIL_NOT_FOUND: Email ini belum terdaftar. Silakan buat akun baru terlebih dahulu.");
          }
          if (!existingUser.password) {
            throw new Error("GOOGLE_ACCOUNT: Akun ini terdaftar tanpa password (misal: via Google). Silakan masuk menggunakan Google.");
          }
          const isValidPassword = await bcrypt.compare(password, existingUser.password);
          if (!isValidPassword) {
            throw new Error("INVALID_PASSWORD: Kata sandi yang Anda masukkan salah.");
          }
          if (!existingUser.householdId) {
            throw new Error("HOUSEHOLD_MISSING: Akun Anda tidak terhubung ke Keluarga. Silakan hubungi dukungan.");
          }

          return {
            id: existingUser.id,
            email: existingUser.email,
            name: existingUser.name,
            image: existingUser.image,
            role: existingUser.role,
            householdId: existingUser.householdId!,
          };
        }
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!user || !user.email) {
        return false;
      }

      if (account?.provider !== "google") {
        return true;
      }

      try {
        const cookieStore = await cookies();
        const inviteCodeParam = cookieStore.get("pending_invite_code")?.value;
        const registerRoleParam = cookieStore.get("pending_register_role")?.value;
        const householdNameParam = cookieStore.get("pending_household_name")?.value;

        // Hapus cookies setelah digunakan (dibungkus try/catch: pada rute GET,
        // Next.js melarang modifikasi cookie, dan kegagalan di sini tidak boleh
        // membatalkan proses login Google)
        try {
          if (inviteCodeParam) cookieStore.delete("pending_invite_code");
          if (registerRoleParam) cookieStore.delete("pending_register_role");
          if (householdNameParam) cookieStore.delete("pending_household_name");
        } catch (cookieErr) {
          console.error("Google signIn cleanup cookie error:", cookieErr);
        }

        const existingUser = await prisma.user.findUnique({
          where: { email: user.email as string },
          select: { id: true, email: true, name: true, image: true, role: true, householdId: true },
        });

        if (existingUser) {
          // Skenario: User sudah ada di database, ini adalah login
          if (!existingUser.householdId) {
            // Perbaiki user lama yang belum punya household
            let finalHouseholdId: string;
            let finalRole: UserRole;

            if (registerRoleParam === "MEMBER" && inviteCodeParam) {
              const household = await findHouseholdByInviteCode(inviteCodeParam);
              if (!household) {
                try {
                  cookieStore.set("auth_error", "KODE_INVALID_GOOGLE", { maxAge: 60 });
                } catch (e) {
                  // Ignore cookie modification restriction in GET handler
                }
                return false;
              }
              finalHouseholdId = household.id;
              finalRole = UserRole.MEMBER;
            } else {
              const emailPrefix = user.email ? user.email.split("@")[0] : "Anon";
              const newHouseholdName = householdNameParam || `Keluarga ${user.name || emailPrefix}`;
              const household = await prisma.household.create({
                data: {
                  name: newHouseholdName,
                  currency: "IDR",
                  inviteCode: generateInviteCode(),
                },
              });
              finalHouseholdId = household.id;
              finalRole = UserRole.ADMIN;
              // Isi kategori default untuk keluarga baru
              await ensureDefaultCategories(finalHouseholdId);
            }

            const updatedUser = await prisma.user.update({
              where: { id: existingUser.id },
              data: {
                householdId: finalHouseholdId,
                role: finalRole,
                name: user.name || existingUser.name,
                image: user.image || existingUser.image,
              },
            });

            user.id = updatedUser.id;
            user.name = updatedUser.name;
            user.email = updatedUser.email;
            user.image = updatedUser.image;
            user.householdId = updatedUser.householdId!;
            user.role = updatedUser.role;
          } else {
            // User sudah lengkap, update nama/image jika berubah
            if (user.name !== existingUser.name || user.image !== existingUser.image) {
              await prisma.user.update({
                where: { id: existingUser.id },
                data: { name: user.name, image: user.image },
              });
            }
            user.id = existingUser.id;
            user.name = existingUser.name;
            user.email = existingUser.email;
            user.image = existingUser.image;
            user.householdId = existingUser.householdId!;
            user.role = existingUser.role;
          }
        } else {
          // Skenario: User belum ada di database, ini adalah pendaftaran baru via Google
          let finalHouseholdId: string;
          let finalRole: UserRole;
          const defaultName = profile?.name || user.name || user.email?.split("@")[0] || "User";

          if (registerRoleParam === "MEMBER" && inviteCodeParam) {
            const household = await findHouseholdByInviteCode(inviteCodeParam);
            if (!household) {
              try {
                cookieStore.set("auth_error", "KODE_INVALID_GOOGLE", { maxAge: 60 });
              } catch (e) {
                // Ignore cookie modification restriction in GET handler
              }
              return false;
            }
            finalHouseholdId = household.id;
            finalRole = UserRole.MEMBER;
          } else {
            const newHouseholdName = householdNameParam || `Keluarga ${defaultName}`;
            const household = await prisma.household.create({
              data: {
                name: newHouseholdName,
                currency: "IDR",
                inviteCode: generateInviteCode(),
              },
            });
            finalHouseholdId = household.id;
            finalRole = UserRole.ADMIN;
            // Isi kategori default untuk keluarga baru
            await ensureDefaultCategories(finalHouseholdId);
          }

          const newUser = await prisma.user.create({
            data: {
              email: user.email!,
              name: defaultName,
              image: user.image,
              role: finalRole,
              householdId: finalHouseholdId,
            },
          });

          user.id = newUser.id;
          user.name = newUser.name;
          user.email = newUser.email;
          user.image = newUser.image;
          user.householdId = newUser.householdId!;
          user.role = newUser.role;
        }

        return true;
      } catch (error) {
        console.error("Google signIn callback error:", error);
        return false;
      }
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.householdId = user.householdId;
        return token;
      }
      if (trigger === "update" && session?.householdId !== undefined) {
        token.householdId = session.householdId;
        token.role = session.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as UserRole;
        if (token.householdId) {
          session.user.householdId = token.householdId as string;
        }
      }
      return session;
    },
  },
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
