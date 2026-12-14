# src/lib/access.shared.ts — replace these two pieces

## 1. AuthUserLike type
```ts
export type AuthUserLike = {
  email?: string | null;
  app_metadata?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
};
```

## 2. isSuperAdminUser
```ts
export function isSuperAdminUser(user: AuthUserLike | null | undefined) {
  if (!user) return false;
  if ((user.email ?? "").toLowerCase() === "admin@app.local") return true;
  // Only app_metadata is trusted. user_metadata can be edited by the signed-in user
  // themselves, so it must never grant admin rights or skip the forced password change.
  const appRole = (user.app_metadata ?? {})["role"];
  return typeof appRole === "string" && appRole === "super_admin";
}
```
`mustSetPassword` stays exactly as it is.
