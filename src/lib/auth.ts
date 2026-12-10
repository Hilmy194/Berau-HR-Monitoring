import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import { isAllowedLoginEmail } from "@/lib/auth-domains";

interface RegisteredUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  allowedRoutes: unknown;
}

function parseAllowedRoutes(raw: unknown): string[] | null {
  if (!raw) return null;
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

function resolveEffectiveRole(email: string, name: string, baseRole: string): string {
  const normalizedEmail = email.toLowerCase();
  const normalizedName = name.toLowerCase();
  // Kenali otomatis posisi supervisor / GM atasan dalam SO
  if (
    normalizedEmail.includes("febriwiadi") ||
    normalizedEmail.includes("supervisor") ||
    normalizedName.includes("febriwiadi") ||
    normalizedName.includes("arya dhamar")
  ) {
    return "MANAGER";
  }
  return baseRole;
}

async function findRegisteredUserByEmail(email: string) {
  const normalizedEmail = email.toLowerCase().trim();
  const users = await prisma.$queryRaw<RegisteredUserRow[]>`
    SELECT id, name, email, role, "allowedRoutes"
    FROM "User"
    WHERE LOWER(email) = ${normalizedEmail}
    LIMIT 1
  `;

  const user = users[0];
  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: resolveEffectiveRole(user.email, user.name, user.role),
    allowedRoutes: parseAllowedRoutes(user.allowedRoutes),
  };
}

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    signOut: "/signout",
    error: "/login",
  },
  providers: [
    CredentialsProvider({
      id: "credentials",
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (process.env.ENABLE_MANUAL_LOGIN !== "true") {
          throw new Error("ManualLoginDisabled");
        }
        const email = credentials?.email?.toLowerCase().trim();
        const password = credentials?.password;
        if (!email || !password) return null;

        if (!isAllowedLoginEmail(email)) {
          throw new Error("DomainNotAllowed");
        }

        const registeredUser = await findRegisteredUserByEmail(email);
        if (!registeredUser) {
          throw new Error("AccountNotRegistered");
        }

        if (password !== "password") {
          throw new Error("InvalidCredentials");
        }

        return {
          id: registeredUser.id,
          name: registeredUser.name,
          email: registeredUser.email,
          role: registeredUser.role,
          allowedRoutes: registeredUser.allowedRoutes,
        };
      },
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      authorization: {
        params: {
          prompt: "select_account",
        },
      },
    }),
  ],
  callbacks: {
    async signIn({ account, profile, user }) {
      const rawEmail = user?.email ?? (profile as { email?: string } | undefined)?.email;
      const email = rawEmail?.toLowerCase().trim();

      if (!email) {
        return "/login?error=AccountNotRegistered";
      }

      if (account?.provider === "google") {
        const emailVerified = (profile as { email_verified?: boolean } | undefined)?.email_verified;
        if (emailVerified === false) {
          return "/login?error=AccessDenied";
        }
      }

      if (!isAllowedLoginEmail(email)) {
        return "/login?error=DomainNotAllowed";
      }

      // Mode Ketat (Whitelist): hanya izinkan email yang sudah terdaftar di Manajemen Pengguna ("User")
      try {
        const registeredUser = await findRegisteredUserByEmail(email);
        if (!registeredUser) {
          return "/login?error=AccountNotRegistered";
        }
      } catch (err) {
        console.error("[NextAuth signIn] Gagal memeriksa user di database:", err);
        return "/login?error=DatabaseError";
      }

      return true;
    },
    async jwt({ token, user }) {
      const email = (user?.email ?? (token.email as string | undefined))?.toLowerCase().trim();
      if (email) {
        try {
          const registeredUser = await findRegisteredUserByEmail(email);
          if (registeredUser) {
            token.id = registeredUser.id;
            token.role = registeredUser.role;
            token.email = registeredUser.email;
            token.name = registeredUser.name;
            token.allowedRoutes = registeredUser.allowedRoutes;
          }
        } catch (err) {
          console.error("[NextAuth jwt] Gagal menyegarkan role user dari database:", err);
        }
      }
      const tokEmail = (token.email as string | undefined)?.toLowerCase() ?? "";
      if (tokEmail.includes("febriwiadi") || (token.name as string)?.toLowerCase().includes("febriwiadi")) {
        token.role = "MANAGER";
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.user.email = token.email as string;
        session.user.name = token.name as string;
        session.user.allowedRoutes = (token.allowedRoutes as string[]) ?? null;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
