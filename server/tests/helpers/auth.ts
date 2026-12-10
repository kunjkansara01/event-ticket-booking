import bcrypt from "bcryptjs";
import { signToken } from "../../src/auth/jwt.js";
import { usersRepo, toPublicUser, type PublicUser } from "../../src/auth/users.repo.js";

let counter = 0;

/** Insert a user directly (bypassing HTTP) and return a usable Bearer token. */
export async function createUser(
  role: "user" | "admin" = "user"
): Promise<{ user: PublicUser; token: string }> {
  counter += 1;
  const row = await usersRepo.create(
    role === "admin" ? `Admin ${counter}` : `User ${counter}`,
    `${role}${counter}-${Date.now()}@example.com`,
    await bcrypt.hash("password-123", 4),
    role
  );
  const user = toPublicUser(row);
  return { user, token: signToken({ sub: user.id, role: user.role }) };
}

export const createAdmin = () => createUser("admin");
