import { Router } from "express";
import { z } from "zod";
import { NotFoundError } from "../errors.js";
import { authService } from "./auth.service.js";
import { requireAuth, type AuthenticatedRequest } from "./middleware.js";
import { usersRepo, toPublicUser } from "./users.repo.js";

const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100)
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

authRouter.get("/me", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const row = await usersRepo.findById(req.auth!.userId);
    if (!row) throw new NotFoundError("User no longer exists");
    res.json({ user: toPublicUser(row) });
  } catch (err) {
    next(err);
  }
});
