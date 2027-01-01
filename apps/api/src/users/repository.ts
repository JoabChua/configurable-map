import type { DatabaseSync } from "node:sqlite";
import type { User } from "@configurable-map/shared";

export class UserRepository {
  constructor(private readonly db: DatabaseSync) {}

  list(): User[] {
    return this.db.prepare("SELECT id, name FROM users ORDER BY name").all() as User[];
  }

  find(id: string): User | undefined {
    return this.db.prepare("SELECT id, name FROM users WHERE id = ?").get(id) as User | undefined;
  }
}
