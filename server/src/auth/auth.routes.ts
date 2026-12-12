import { Router } from "express";
import { z } from "zod";
import { authService } from "./auth.service.js";
import { requireAuth, type AuthenticatedRequest } from "./middleware.js";

/** bcrypt only reads the first 72 bytes; anything past that would be silently ignored. */
const BCRYPT_MAX_BYTES = 72;

const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .refine(
      (p) => Buffer.byteLength(p, "utf8") <= BCRYPT_MAX_BYTES,
      `Password must be at most ${BCRYPT_MAX_BYTES} bytes`
    )
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1)
});

export const authRouter = Router();

authRouter.post("/register", async (req, res, next) => {
  try {
    const { name, email, password } = registerSchema.parse(req.body);
    const result = await authService.register(name, email, password);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    res.json(await authService.login(email, password));
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me", requireAuth, (req: AuthenticatedRequest, res) => {
  // requireAuth has already loaded the (current) user.
  res.json({ user: req.auth!.user });
});
