import bcrypt from "bcryptjs";
import { ConflictError, UnauthorizedError } from "../errors.js";
import { signToken } from "./jwt.js";
import { usersRepo, toPublicUser, type PublicUser } from "./users.repo.js";

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export const authService = {
  async register(name: string, email: string, password: string): Promise<AuthResult> {
    const existing = await usersRepo.findByEmail(email);
    if (existing) {
      throw new ConflictError("EMAIL_TAKEN", "An account with this email already exists");
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const row = await usersRepo.create(name, email, passwordHash);
    const user = toPublicUser(row);
    return { user, token: signToken({ sub: user.id, role: user.role }) };
  },

  async login(email: string, password: string): Promise<AuthResult> {
    const row = await usersRepo.findByEmail(email);
    // Same error for unknown email and wrong password: no user enumeration.
    const invalid = new UnauthorizedError(
      "INVALID_CREDENTIALS",
      "Incorrect email or password"
    );
    if (!row) throw invalid;
    const ok = await bcrypt.compare(password, row.password_hash);
    if (!ok) throw invalid;
    const user = toPublicUser(row);
    return { user, token: signToken({ sub: user.id, role: user.role }) };
  }
};
