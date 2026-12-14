# src/lib/users.server.ts — fix in saveAppUser

The block after the `if (input.id) { ... } else { ... }` is missing its `if (existing) {`
guard and has one extra closing brace, so the file does not parse. Replace everything from
`  let existing: AppUserRow | null = null;` down to (but not including) `  const values = {` with:

```ts
  let existing: AppUserRow | null = null;
  if (input.id) {
    const { data, error } = await supabaseAdmin
      .from("app_users")
      .select("*")
      .eq("id", input.id)
      .maybeSingle();
    if (error || !data) throw new Error("The selected app user could not be found.");
    existing = data;
  } else {
    const { data, error } = await supabaseAdmin
      .from("app_users")
      .select("*")
      .ilike("email", email)
      .maybeSingle();
    if (error) {
      console.error(error);
      throw new Error("Couldn't check whether this person already exists.");
    }
    existing = data;
  }
  if (
    existing &&
    existing.role === "super_admin" &&
    existing.active &&
    (input.role !== "super_admin" || !input.active)
  ) {
    const { count, error: countError } = await supabaseAdmin
      .from("app_users")
      .select("id", { count: "exact", head: true })
      .eq("role", "super_admin")
      .eq("active", true)
      .neq("id", existing.id);
    if (countError || (count ?? 0) === 0) throw new Error("Keep at least one active Super Admin.");
  }

