import { pool } from "../db/pool.js";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: "user" | "admin";
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
}

export function toPublicUser(row: UserRow): PublicUser {
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

export const usersRepo = {
  async create(
    name: string,
    email: string,
    passwordHash: string,
    role: "user" | "admin" = "user"
  ): Promise<UserRow> {
    const { rows } = await pool.query<UserRow>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, password_hash, role`,
      [name, email, passwordHash, role]
    );
    return rows[0]!;
  },

  async findByEmail(email: string): Promise<UserRow | null> {
    const { rows } = await pool.query<UserRow>(
      `SELECT id, name, email, password_hash, role FROM users WHERE email = $1`,
      [email]
    );
    return rows[0] ?? null;
  },

  async findById(id: string): Promise<UserRow | null> {
    const { rows } = await pool.query<UserRow>(
      `SELECT id, name, email, password_hash, role FROM users WHERE id = $1`,
      [id]
    );
    return rows[0] ?? null;
  }
};
