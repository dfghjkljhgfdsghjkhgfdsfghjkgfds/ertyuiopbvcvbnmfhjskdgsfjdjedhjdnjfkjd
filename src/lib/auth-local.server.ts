import { hashPassword, verifyPassword, toPublicUser, type User, type PublicUser } from "@/lib/auth";

type LocalAuthStore = Map<string, User>;

const globalAuth = globalThis as unknown as { __lightmartLocalUsers?: LocalAuthStore };
const users = globalAuth.__lightmartLocalUsers ?? new Map<string, User>();
globalAuth.__lightmartLocalUsers = users;

function byEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  return [...users.values()].find((user) => user.email === normalized) ?? null;
}

export function getLocalUserById(id: string) {
  return users.get(id) ?? null;
}

async function issueSession(user: User) {
  const { startSession } = await import("@/lib/session.server");
  await startSession("customer", user);
}

export async function registerImpl(data: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> {
  const email = data.email.trim().toLowerCase();
  if (byEmail(email)) {
    return { success: false, error: "An account with this email already exists." };
  }

  const now = new Date().toISOString();
  const user: User = {
    id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: data.name.trim(),
    email,
    phone: data.phone?.trim() || null,
    passwordHash: await hashPassword(data.password),
    role: "customer",
    isActive: true,
    avatarUrl: null,
    createdAt: now,
    updatedAt: now,
  };
  users.set(user.id, user);
  await issueSession(user);
  return { success: true, user: toPublicUser(user) };
}

export async function loginImpl(data: {
  email: string;
  password: string;
}): Promise<{ success: true; user: PublicUser } | { success: false; error: string }> {
  const user = byEmail(data.email);
  if (!user || !(await verifyPassword(data.password, user.passwordHash))) {
    return { success: false, error: "Invalid email or password." };
  }
  await issueSession(user);
  return { success: true, user: toPublicUser(user) };
}

export async function logoutImpl(): Promise<{ success: true }> {
  const { endSession } = await import("@/lib/session.server");
  await endSession("customer");
  return { success: true };
}

export async function getSessionImpl(): Promise<{ user: PublicUser } | { user: null }> {
  const { readSession } = await import("@/lib/session.server");
  const payload = await readSession("customer");
  const user = payload ? getLocalUserById(payload.sub) : null;
  return user ? { user: toPublicUser(user) } : { user: null };
}

export async function refreshSessionImpl() {
  const session = await getSessionImpl();
  return session.user
    ? { success: true as const, user: session.user }
    : { success: false as const };
}

export async function updateProfileImpl(data: {
  name: string;
  email: string;
  phone?: string | null | undefined;
  gender?: string | null | undefined;
  dateOfBirth?: string | null | undefined;
}) {
  const { readSession } = await import("@/lib/session.server");
  const payload = await readSession("customer");
  if (!payload) return { success: false as const, error: "Please sign in again." };
  const user = getLocalUserById(payload.sub);
  if (!user) return { success: false as const, error: "User not found." };
  const existing = byEmail(data.email);
  if (existing && existing.id !== user.id) {
    return { success: false as const, error: "Email is already in use." };
  }
  user.name = data.name.trim();
  user.email = data.email.trim().toLowerCase();
  if (data.phone !== undefined) user.phone = data.phone || null;
  if (data.gender !== undefined) user.gender = data.gender || null;
  if (data.dateOfBirth !== undefined) user.dateOfBirth = data.dateOfBirth || null;
  user.updatedAt = new Date().toISOString();
  await issueSession(user);
  return { success: true as const, user: toPublicUser(user) };
}

export async function changePasswordImpl(data: { currentPassword: string; newPassword: string }) {
  const { readSession, endSession } = await import("@/lib/session.server");
  const payload = await readSession("customer");
  const user = payload ? getLocalUserById(payload.sub) : null;
  if (!user) return { success: false as const, error: "Please sign in again." };
  if (!(await verifyPassword(data.currentPassword, user.passwordHash))) {
    return { success: false as const, error: "Current password is incorrect." };
  }
  user.passwordHash = await hashPassword(data.newPassword);
  user.updatedAt = new Date().toISOString();
  await endSession("customer");
  return { success: true as const };
}

export async function updateAvatarImpl(_base64: string | null) {
  return { success: false as const, error: "Photo upload needs the database (USE_DB=true)." };
}
