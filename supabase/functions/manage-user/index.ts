import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type Payload = {
  action?: string;
  username?: string;
  password?: string;
  role?: string;
  regions?: string[];
  userId?: string;
  newTempPassword?: string;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token || token.split(".").length !== 3) {
      return json({ error: "Unauthorized" }, 401);
    }

    const adminKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!adminKey) {
      return json({ error: "Server configuration error" }, 500);
    }
    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      adminKey,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    // Verify the caller's JWT and confirm they are a Super Admin.
    const { data: claimsData, error: verifyError } = await admin.auth.getClaims(token);
    const claims = claimsData?.claims;
    if (verifyError || !claims?.sub) {
      return json({ error: "Unauthorized" }, 401);
    }
    const email = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
    const metaRole = (claims as Record<string, unknown>)["user_metadata"] !== null &&
        typeof (claims as Record<string, unknown>)["user_metadata"] === "object"
      ? ((claims as Record<string, unknown>)["user_metadata"] as Record<string, unknown>)["role"]
      : undefined;
    const { data: superAdminRow, error: roleError } = await admin
      .from("app_users")
      .select("id,role,active")
      .eq("user_id", claims.sub)
      .maybeSingle();
    if (roleError) {
      console.error(roleError);
      return json({ error: "Server error" }, 500);
    }
    const isSuperAdmin =
      (superAdminRow?.active === true && superAdminRow?.role === "super_admin") ||
      email === "admin@app.local" ||
      metaRole === "super_admin";
    if (!isSuperAdmin) {
      return json({ error: "Super Admin access is required." }, 403);
    }

    const body = (await req.json().catch(() => ({}))) as Payload;
    const action = body.action;

    if (action === "create") {
      const username = (body.username ?? "").trim();
      const password = body.password ?? "";
      const role = body.role ?? "user";
      if (!username || password.length < 6) {
        return json({ error: "Username and a password of at least 6 characters are required." }, 400);
      }
      const email = `${username.toLowerCase()}@app.local`;
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { username, role, must_change_password: true },
      });
      if (createError) {
        console.error(createError);
        return json({ error: "Couldn't create the user. The username may already exist." }, 400);
      }
      const authUser = created?.user;
      if (!authUser) {
        return json({ error: "Couldn't create the user." }, 500);
      }
      const { error: insertError } = await admin
        .from("app_users")
        .upsert(
          { user_id: authUser.id, email, full_name: username, role, active: true },
          { onConflict: "user_id" },
        );
      if (insertError) {
        console.error(insertError);
        return json({ error: "User created, but saving their profile failed." }, 500);
      }
      const regions = [...new Set(body.regions ?? [])]
        .map((region) => region.trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b));
      if (role !== "super_admin" && regions.length > 0) {
        const { data: saved, error: savedError } = await admin
          .from("app_users")
          .select("id")
          .eq("user_id", authUser.id)
          .maybeSingle();
        if (savedError || !saved) {
          console.error(savedError);
          return json({ error: "User created, but saving their regions failed." }, 500);
        }
        const { error: regionsError } = await admin
          .from("app_user_regions")
          .insert(regions.map((region_name) => ({ app_user_id: saved.id, region_name })));
        if (regionsError) {
          console.error(regionsError);
          return json({ error: "User created, but saving their regions failed." }, 500);
        }
      }
      return json({ ok: true, userId: authUser.id }, 200);
    }

    if (action === "reset_password") {
      const userId = (body.userId ?? "").trim();
      const newTempPassword = body.newTempPassword ?? "";
      if (!userId || newTempPassword.length < 6) {
        return json({ error: "User and a new temporary password of at least 6 characters are required." }, 400);
      }
      const { data: existing, error: getError } = await admin.auth.admin.getUserById(userId);
      if (getError || !existing?.user) {
        return json({ error: "Couldn't find that user." }, 404);
      }
      const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
        password: newTempPassword,
        user_metadata: {
          ...(existing.user.user_metadata ?? {}),
          must_change_password: true,
        },
      });
      if (updateError) {
        console.error(updateError);
        return json({ error: "Couldn't reset the password." }, 400);
      }
      return json({ ok: true }, 200);
    }

    return json({ error: "Unknown action." }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: "Unexpected server error." }, 500);
  }
});

function json(data: unknown, status: number) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
