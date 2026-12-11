import bcrypt from "bcryptjs";
import { ConflictError, UnauthorizedError, isUniqueViolation } from "../errors.js";
import { signToken } from "./jwt.js";
import { usersRepo, toPublicUser, type PublicUser } from "./users.repo.js";

export interface AuthResult {
  user: PublicUser;
  token: string;
}

const BCRYPT_COST = 10;

/**
 * User enumeration, the one deliberate choice:
 * - Login reveals nothing. Unknown email and wrong password give the same 401, and an unknown
 *   email still runs a bcrypt compare (against this dummy hash) so the two take the same time.
 * - Register does say "email already taken" (409 EMAIL_TAKEN): a sign-up form that hides it
 *   only confuses real users. The /api/auth rate limit (see app.ts) bounds how fast anyone can
 *   probe emails that way.
 */
const DUMMY_HASH = bcrypt.hashSync("timing-equaliser-not-a-real-password", BCRYPT_COST);

const emailTaken = () =>
  new ConflictError("EMAIL_TAKEN", "An account with this email already exists");

export const authService = {
  async register(name: string, email: string, password: string): Promise<AuthResult> {
    // The pre-check gives the common case a fast answer; the UNIQUE index settles races.
    if (await usersRepo.findByEmail(email)) throw emailTaken();
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    const row = await usersRepo.create(name, email, passwordHash).catch((err: unknown) => {
      throw isUniqueViolation(err, "users_email_key") ? emailTaken() : err;
    });
    const user = toPublicUser(row);
    return { user, token: signToken({ sub: user.id, role: user.role }) };
  },

  async login(email: string, password: string): Promise<AuthResult> {
    const row = await usersRepo.findByEmail(email);
    // Always compare, so an unknown email costs as much time as a wrong password.
    const ok = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
    const invalid = new UnauthorizedError(
      "INVALID_CREDENTIALS",
      "Incorrect email or password"
    );
    if (!row || !ok) throw invalid;
    const user = toPublicUser(row);
    return { user, token: signToken({ sub: user.id, role: user.role }) };
  }
};
