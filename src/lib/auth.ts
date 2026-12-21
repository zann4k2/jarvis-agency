import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { sql } from "./db";
import { hashToken, newId, newSessionToken } from "./ids";

export const SESSION_COOKIE = "jarvis_session";
const SESSION_DAYS = 14;

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  isOwner: boolean;
  workspaceId: string;
};

type UserRow = {
  id: string;
  email: string;
  display_name: string;
  is_owner: boolean;
  workspace_id: string;
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string): Promise<string> {
  const token = newSessionToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await sql(
    "insert into sessions (id, user_id, token_hash, expires_at) values ($1, $2, $3, $4)",
    [newId(), userId, hashToken(token), expires.toISOString()],
  );
  return token;
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (!token) return;
  await sql("delete from sessions where token_hash = $1", [hashToken(token)]);
}

export async function readSessionToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value;
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const token = await readSessionToken();
  if (!token) return null;
  const rows = await sql<UserRow>(
    `select u.id, u.email, u.display_name, u.is_owner, w.id as workspace_id
     from sessions s
     join users u on u.id = s.user_id
     join workspaces w on w.user_id = u.id
     where s.token_hash = $1 and s.expires_at > now()
     limit 1`,
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    isOwner: Boolean(row.is_owner),
    workspaceId: row.workspace_id,
  };
}

export async function requireUser(): Promise<SessionUser | { error: string; status: number }> {
  const user = await getSessionUser();
  if (!user) return { error: "Sign in required.", status: 401 };
  return user;
}

export function isAuthError(
  value: SessionUser | { error: string; status: number },
): value is { error: string; status: number } {
  return "error" in value;
}

export async function userCount(): Promise<number> {
  const rows = await sql<{ n: string | number }>("select count(*)::int as n from users");
  return Number(rows[0]?.n ?? 0);
}

export async function logActivity(workspaceId: string, kind: string, summary: string): Promise<void> {
  await sql("insert into activity (id, workspace_id, kind, summary) values ($1, $2, $3, $4)", [
    newId(),
    workspaceId,
    kind,
    summary.slice(0, 240),
  ]);
}
