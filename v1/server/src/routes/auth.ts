import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, userIdOf } from "../auth/middleware.ts";
import { clearAuthCookie, setAuthCookie } from "../auth/tokens.ts";
import { messagesLeftToday } from "../chat/daily-limit.ts";
import { BCRYPT_ROUNDS } from "../config.ts";
import { db } from "../db/client.ts";
import { users, type User } from "../db/schema.ts";
import { HttpError } from "../lib/errors.ts";
import { createSampleSpace } from "../lib/sample-space.ts";

export const authRouter = Router();

const SignupBody = z.object({
  email: z.email().transform((e) => e.toLowerCase()),
  password: z.string().min(8, "at least 8 characters").max(72), // bcrypt reads at most 72 bytes
  username: z.string().trim().min(3).max(30).optional(),
  firstName: z.string().trim().max(50).optional(),
  lastName: z.string().trim().max(50).optional(),
});

const LoginBody = z.object({
  email: z.email().transform((e) => e.toLowerCase()),
  password: z.string().min(1),
});

/** The user as the API returns it: never the password hash. */
const publicUser = ({ passwordHash: _hash, ...user }: User) => user;

authRouter.post("/auth/signup", async (req, res) => {
  const body = SignupBody.parse(req.body);

  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, body.email));
  if (taken) throw new HttpError(409, "An account with this email already exists.");

  const [user] = await db
    .insert(users)
    .values({
      email: body.email,
      username: body.username,
      firstName: body.firstName,
      lastName: body.lastName,
      passwordHash: await bcrypt.hash(body.password, BCRYPT_ROUNDS),
    })
    .returning();

  // A ready sample space to try right away. If it fails, the account still works.
  await createSampleSpace(user.id).catch((err) => console.error("Could not create the sample space:", err));

  setAuthCookie(res, user.id);
  res.status(201).json({ user: publicUser(user) });
});

authRouter.post("/auth/login", async (req, res) => {
  const body = LoginBody.parse(req.body);

  const [user] = await db.select().from(users).where(eq(users.email, body.email));
  // Same message for "no such user" and "wrong password", so emails can't be probed
  const ok = user && (await bcrypt.compare(body.password, user.passwordHash));
  if (!ok) throw new HttpError(401, "Invalid email or password.");

  setAuthCookie(res, user.id);
  res.json({ user: publicUser(user) });
});

authRouter.post("/auth/logout", (_req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const [user] = await db.select().from(users).where(eq(users.id, userIdOf(req)));
  if (!user) throw new HttpError(401, "Please log in.");
  res.json({ user: { ...publicUser(user), messagesLeftToday: await messagesLeftToday(user.id) } });
});
