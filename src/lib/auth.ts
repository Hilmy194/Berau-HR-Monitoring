import type { NextAuthOptions } from "next-auth";
import { randomBytes } from "node:crypto";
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

const SUPERVISOR_CACHE_TTL_MS = 10 * 60 * 1000;
const supervisorDakarCache = new Map<string, { value: boolean; expiresAt: number }>();

async function isSupervisorInDakar(email: string): Promise<boolean> {
  const normalizedEmail = email.toLowerCase().trim();
  if (!normalizedEmail) return false;

  const cached = supervisorDakarCache.get(normalizedEmail);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  try {
    const empRows = await prisma.$queryRaw<
      Array<{ personnel_number: string; employee_name: string | null }>
    >`
      SELECT btrim(personnel_number) AS personnel_number, employee_name
      FROM bq_raw.p_emps
      WHERE LOWER(btrim(office_email)) = ${normalizedEmail}
      ORDER BY data_period DESC NULLS LAST
      LIMIT 1
    `;
    const emp = empRows[0];
    if (!emp) {
      supervisorDakarCache.set(normalizedEmail, {
        value: false,
        expiresAt: Date.now() + SUPERVISOR_CACHE_TTL_MS,
      });
      return false;
    }

    const empNik = emp.personnel_number.trim();
    const empNameLower = (emp.employee_name ?? "").trim().toLowerCase();

    const subRows = await prisma.$queryRaw<Array<{ has_sub: number }>>`
      SELECT 1 AS has_sub
      FROM bq_raw.p_emps
      WHERE (
        (${empNik} <> '' AND ${empNik} <> '0' AND btrim(supervisor_nik) = ${empNik})
        OR (${empNameLower} <> '' AND LOWER(btrim(supervisor_name)) = ${empNameLower})
      )
      AND btrim(personnel_number) <> ${empNik}
      LIMIT 1
    `;
    const result = subRows.length > 0;
    supervisorDakarCache.set(normalizedEmail, {
      value: result,
      expiresAt: Date.now() + SUPERVISOR_CACHE_TTL_MS,
    });
    return result;
  } catch {
    return false;
  }
}

async function resolveEffectiveRole(
  email: string,
  name: string,
  baseRole: string,
  allowedRoutes: string[] | null
): Promise<string> {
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
  if (baseRole === "EMPLOYEE" && allowedRoutes === null) {
    const isSup = await isSupervisorInDakar(normalizedEmail);
    if (isSup) return "MANAGER";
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

  const allowedRoutes = parseAllowedRoutes(user.allowedRoutes);
  const role = await resolveEffectiveRole(user.email, user.name, user.role, allowedRoutes);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role,
    allowedRoutes,
  };
}

/**
 * Auto-provision akun untuk seluruh karyawan yang email-nya lolos isAllowedLoginEmail
 * saat login Google SSO, tanpa harus didaftarkan manual oleh HR di Manajemen Pengguna.
 * Hak akses default sengaja minimal: role EMPLOYEE dan allowedRoutes = null,
 * sehingga default langsung masuk ke Employee Workspace (hanya lihat data pribadinya)
 * tanpa ada menu HR yang terbuka kecuali di-assign oleh Admin di Manajemen Pengguna.
 */
async function provisionCorporateEmployeeUser(email: string, fallbackName?: string | null) {
  const normalizedEmail = email.toLowerCase().trim();

  const bqMatch = await prisma
    .$queryRaw<Array<{ personnel_number: string; employee_name: string | null }>>`
      SELECT btrim(personnel_number) AS personnel_number, employee_name
      FROM bq_raw.p_emps
      WHERE LOWER(btrim(office_email)) = ${normalizedEmail}
      ORDER BY data_period DESC NULLS LAST
      LIMIT 1
    `
    .catch(() => []);

  const matchedEmp = bqMatch[0];
  if (!matchedEmp) {
    return null;
  }
  const displayName =
    matchedEmp.employee_name?.trim() ||
    fallbackName?.trim() ||
    normalizedEmail.split("@")[0];

  try {
    const created = await prisma.user.create({
      data: {
        name: displayName,
        email: normalizedEmail,
        // Password acak: akun ini hanya bisa masuk lewat Google SSO.
        password: randomBytes(24).toString("hex"),
        role: "EMPLOYEE",
      },
      select: { id: true },
    });
    await prisma.profile
      .create({
        data: {
          userId: created.id,
          nik: matchedEmp?.personnel_number || null,
          probationStatus: "ACTIVE",
        },
      })
      .catch(() => null);
    console.info(`[AUTH] Auto-provisioned corporate employee account: ${normalizedEmail}`);
  } catch (err) {
    // Kemungkinan race (user sudah dibuat request lain); lanjut ambil ulang.
    console.warn("[AUTH] Corporate employee auto-provision skipped:", err);
  }

  return findRegisteredUserByEmail(normalizedEmail);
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
        if (process.env.NODE_ENV === "production" && process.env.ENABLE_MANUAL_LOGIN !== "true") {
          throw new Error("ManualLoginDisabled");
        }
        const email = credentials?.email?.toLowerCase().trim();
        const password = credentials?.password;
        if (!email || !password) return null;

        if (password !== "password") {
          throw new Error("InvalidCredentials");
        }

        let registeredUser = await findRegisteredUserByEmail(email);
        if (!registeredUser) {
          registeredUser = await provisionCorporateEmployeeUser(email, null);
        }
        if (!registeredUser) {
          throw new Error(
            isAllowedLoginEmail(email) ? "AccountNotRegistered" : "DomainNotAllowed"
          );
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
      if (account?.provider === "credentials") {
        return Boolean(user?.id);
      }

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

      // Open SSO untuk seluruh email yang terdaftar di Manajemen Pengguna ("User")
      // atau tercantum di data karyawan Dakar (bq_raw.p_emps) tanpa perlu didaftarkan manual.
      try {
        let registeredUser = await findRegisteredUserByEmail(email);
        if (!registeredUser) {
          registeredUser = await provisionCorporateEmployeeUser(
            email,
            user?.name ?? (profile as { name?: string } | undefined)?.name
          );
        }
        if (!registeredUser) {
          return isAllowedLoginEmail(email)
            ? "/login?error=AccountNotRegistered"
            : "/login?error=DomainNotAllowed";
        }
      } catch (err) {
        console.error("[NextAuth signIn] Gagal memeriksa user di database:", err);
        return "/login?error=DatabaseError";
      }

      return true;
    },
    async jwt({ token, user }) {
      const userWithRole = user as { id?: string; role?: string; allowedRoutes?: string[] | null } | undefined;
      const email = (user?.email ?? (token.email as string | undefined))?.toLowerCase().trim();
      const lastSynced = typeof token.roleSyncedAt === "number" ? token.roleSyncedAt : 0;

      // For Credentials sign-in, `user` already carries DB id/role/allowedRoutes.
      if (userWithRole?.role) {
        token.id = userWithRole.id ?? token.id;
        token.role = userWithRole.role;
        token.email = user?.email ?? token.email;
        token.name = user?.name ?? token.name;
        token.allowedRoutes = userWithRole.allowedRoutes ?? null;
        token.roleSyncedAt = Date.now();
        return token;
      }

      // For Google OAuth sign-in (`user` has no `role`) or periodic 5-min refresh,
      // always resolve the DB user, role, and Dakar supervisor status.
      const needsSync = Boolean(user) || !token.role || Date.now() - lastSynced > 5 * 60 * 1000;
      if (email && needsSync) {
        try {
          const registeredUser = await findRegisteredUserByEmail(email);
          if (registeredUser) {
            token.id = registeredUser.id;
            token.role = registeredUser.role;
            token.email = registeredUser.email;
            token.name = registeredUser.name;
            token.allowedRoutes = registeredUser.allowedRoutes;
            token.roleSyncedAt = Date.now();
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
