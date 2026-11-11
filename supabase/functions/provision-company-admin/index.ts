import { createClient } from "npm:@supabase/supabase-js@2";

type RequestPayload = {
  adminEmail?: unknown;
  companyName?: unknown;
  companyLogo?: unknown;
  companyLocation?: unknown;
  idempotencyKey?: unknown;
};

type ProvisionRequest = {
  id: string;
  requested_by: string;
  admin_email: string;
  company_name: string;
  company_logo: string | null;
  company_location: string | null;
  auth_user_id: string | null;
  auth_user_created: boolean;
  company_id: string | null;
  profile_id: string | null;
  status: "pending" | "completed" | "failed";
};

type AuthUser = {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
};

type AuthError = { status?: number };

type QueryResult = {
  data: Record<string, unknown> | null;
  error: unknown;
};

type QueryBuilder = PromiseLike<QueryResult> & {
  select(columns?: string): QueryBuilder;
  insert(values: Record<string, unknown>): QueryBuilder;
  update(values: Record<string, unknown>): QueryBuilder;
  eq(column: string, value: string): QueryBuilder;
  maybeSingle(): Promise<QueryResult>;
  single(): Promise<QueryResult>;
};

type AdminApi = {
  auth: {
    getUser(jwt: string): Promise<{
      data: { user: AuthUser | null };
      error: AuthError | null;
    }>;
    admin: {
      listUsers(options: { page: number; perPage: number }): Promise<{
        data: { users: AuthUser[] };
        error: AuthError | null;
      }>;
      getUserById(id: string): Promise<{ data: { user: AuthUser | null }; error: AuthError | null }>;
      inviteUserByEmail(email: string, options: { redirectTo: string }): Promise<{
        data: { user: AuthUser | null };
        error: AuthError | null;
      }>;
      deleteUser(id: string): Promise<{ error: AuthError | null }>;
    };
  };
  from(table: string): QueryBuilder;
  rpc(name: string, args: Record<string, unknown>): Promise<{
    data: Array<Record<string, unknown>> | null;
    error: unknown;
  }>;
};

const tableName = "planner_company_admin_requests";
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status });
}

function corsHeaders(request: Request): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  });
  const origin = request.headers.get("origin");
  if (!origin) return headers;

  const allowedOrigins = (Deno.env.get("PLANNER_INVITE_REDIRECT_URL") ?? "")
    .split(/[\n,]/u)
    .map((value) => {
      try {
        return new URL(value.trim()).origin;
      } catch {
        return "";
      }
    });
  if (allowedOrigins.includes(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function withCors(request: Request, response: Response): Response {
  const headers = new Headers(response.headers);
  corsHeaders(request).forEach((value, key) => headers.set(key, value));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function optionalText(value: unknown, maxLength: number): string | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  if (normalized.length > maxLength) return undefined;
  return normalized || null;
}

function samePayload(
  request: ProvisionRequest,
  userId: string,
  email: string,
  name: string,
  logo: string | null,
  location: string | null,
) {
  return request.requested_by === userId
    && request.admin_email === email
    && request.company_name === name
    && request.company_logo === logo
    && request.company_location === location;
}

function configuredInviteRedirect(request: Request): string | null {
  const configured = Deno.env.get("PLANNER_INVITE_REDIRECT_URL") ?? "";
  const allowedUrls = configured
    .split(/[\n,]/u)
    .map((value) => value.trim())
    .filter(Boolean);
  if (allowedUrls.length === 0) return null;

  const requestOrigin = request.headers.get("origin");
  if (!requestOrigin) return allowedUrls[0];

  let origin: string;
  try {
    origin = new URL(requestOrigin).origin;
  } catch {
    return null;
  }

  for (const candidate of allowedUrls) {
    try {
      const redirect = new URL(candidate);
      if (
        redirect.origin === origin
        && redirect.pathname === "/update-password"
        && !redirect.search
        && !redirect.hash
      ) return redirect.toString();
    } catch {
      // Ignora entradas incorrectas sin permitir que amplíen los destinos.
    }
  }
  return null;
}

async function findAuthUserByEmail(admin: AdminApi, email: string) {
  const perPage = 1000;
  const maxPages = 100;
  for (let page = 1; page <= maxPages; page += 1) {
    const { data: usersResult, error: usersError } = await admin.auth.admin.listUsers({ page, perPage });
    if (usersError) return { user: null, error: "auth_lookup_failed" as const };
    const user = usersResult.users.find((candidate) =>
      candidate.email?.toLowerCase() === email
    );
    if (user) return { user, error: null };
    if (usersResult.users.length < perPage) return { user: null, error: null };
  }
  return { user: null, error: "auth_lookup_limit" as const };
}

async function readRequest(admin: AdminApi, requestId: string) {
  const { data: requestResult, error: requestError } = await admin
    .from(tableName)
    .select("*")
    .eq("id", requestId)
    .maybeSingle();
  return { data: requestResult as unknown as ProvisionRequest | null, error: requestError };
}

async function updateRequest(admin: AdminApi, requestId: string, values: Record<string, unknown>) {
  const { error: updateError } = await admin
    .from(tableName)
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq("id", requestId);
  return !updateError;
}

async function markFailed(admin: AdminApi, requestId: string, code: string) {
  await updateRequest(admin, requestId, {
    status: "failed",
    last_error_code: code,
    auth_user_id: null,
    auth_user_created: false,
  });
}

function completedResponse(request: ProvisionRequest, inviteSent: boolean, repeated = false) {
  return json(repeated ? 200 : 201, {
    status: "completed",
    companyId: request.company_id,
    adminProfileId: request.profile_id,
    inviteSent,
  });
}

async function handleRequest(request: Request, admin: AdminApi): Promise<Response> {
    if (request.method !== "POST") return json(405, { error: "method_not_allowed" });

    let stage = "handler_start";
    try {
    stage = "auth_user_lookup";
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.match(/^Bearer\s+(.+)$/iu)?.[1];
    if (!token) return json(401, { error: "authenticated_user_required" });

    // HS256 legacy JWTs are verified by Supabase Auth itself, not by the JWKS wrapper.
    const { data: authenticatedUserResult, error: authenticationError } = await admin.auth.getUser(token);
    const authenticatedUser = authenticatedUserResult.user;
    const callerId = authenticatedUser?.id ?? "";
    const callerEmail = authenticatedUser?.email?.trim().toLowerCase() ?? "";
    if (authenticationError || !callerId || !callerEmail) {
      return json(401, { error: "authenticated_user_required" });
    }

    const { data: callerProfile, error: callerProfileError } = await admin
      .from("Usuarios")
      .select("id,rol")
      .eq("email", callerEmail)
      .maybeSingle();

    stage = "superadmin_check";

    if (callerProfileError || callerProfile?.rol !== "SUPERADMIN") {
      return json(403, { error: "superadmin_required" });
    }

    let payload: RequestPayload;
    stage = "request_validation";
    try {
      payload = await request.json() as RequestPayload;
    } catch {
      return json(400, { error: "invalid_json" });
    }

    const requestId = typeof payload.idempotencyKey === "string"
      ? payload.idempotencyKey.trim().toLowerCase()
      : "";
    if (!idPattern.test(requestId)) return json(400, { error: "valid_idempotency_key_required" });

    const adminEmail = typeof payload.adminEmail === "string"
      ? payload.adminEmail.trim().toLowerCase()
      : "";
    const companyName = typeof payload.companyName === "string" ? payload.companyName.trim() : "";
    const companyLogo = optionalText(payload.companyLogo, 200);
    const companyLocation = optionalText(payload.companyLocation, 160);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(adminEmail)) {
      return json(400, { error: "valid_admin_email_required" });
    }
    if (!companyName || companyName.length > 120) {
      return json(400, { error: "company_name_required_max_120" });
    }
    if (companyLogo === undefined || companyLocation === undefined) {
      return json(400, { error: "company_field_too_long_or_invalid" });
    }

    stage = "provision_request_read";
    let { data: provision, error: requestReadError } = await readRequest(admin, requestId);
    if (requestReadError) return json(500, { error: "provision_request_lookup_failed" });

    if (!provision) {
      const { data: inserted, error: insertError } = await admin
        .from(tableName)
        .insert({
          id: requestId,
          requested_by: callerId,
          admin_email: adminEmail,
          company_name: companyName,
          company_logo: companyLogo,
          company_location: companyLocation,
        })
        .select("*")
        .single();
      if (insertError) {
        ({ data: provision, error: requestReadError } = await readRequest(admin, requestId));
        if (requestReadError || !provision) return json(500, { error: "provision_request_create_failed" });
      } else {
        provision = inserted as unknown as ProvisionRequest;
      }
    }

    if (!samePayload(provision, callerId, adminEmail, companyName, companyLogo, companyLocation)) {
      return json(409, { error: "idempotency_key_payload_mismatch" });
    }
    if (provision.status === "completed") return completedResponse(provision, false, true);
    if (provision.status === "failed") {
      const reset = await updateRequest(admin, requestId, {
        status: "pending",
        last_error_code: null,
        auth_user_id: null,
        auth_user_created: false,
      });
      if (!reset) return json(500, { error: "provision_request_retry_reset_failed" });
      provision = { ...provision, status: "pending", auth_user_id: null, auth_user_created: false };
    }

    stage = "admin_profile_lookup";
    const { data: existingProfile, error: existingProfileError } = await admin
      .from("Usuarios")
      .select("id")
      .eq("email", adminEmail)
      .maybeSingle();
    if (existingProfileError) return json(500, { error: "planner_profile_lookup_failed" });
    if (existingProfile) return json(409, { error: "planner_profile_already_exists" });

    let authUser: AuthUser | null = null;
    let authUserCreated = provision.auth_user_created;
    let inviteSent = false;

    stage = "admin_auth_user_lookup";
    if (provision.auth_user_id) {
      const { data: authLookupResult, error: authLookupError } = await admin.auth.admin.getUserById(provision.auth_user_id);
      if (!authLookupError && authLookupResult.user?.email?.toLowerCase() === adminEmail) {
        authUser = authLookupResult.user;
      }
    }

    if (!authUser) {
      const found = await findAuthUserByEmail(admin, adminEmail);
      if (found.error) return json(503, { error: found.error });
      authUser = found.user;
    }

    stage = "invite_admin";
    const inviteRedirect = configuredInviteRedirect(request);

    if (authUser && !authUser.email_confirmed_at && !authUserCreated) {
      if (!inviteRedirect) return json(503, { error: "invite_redirect_not_configured" });
      const { data: resendResult, error: resendError } = await admin.auth.admin.inviteUserByEmail(
        adminEmail,
        { redirectTo: inviteRedirect },
      );
      if (resendError || !resendResult.user?.id) {
        return json(resendError?.status === 429 ? 429 : 502, { error: "invite_resend_failed" });
      }
      authUser = resendResult.user;
      inviteSent = true;
    } else if (!authUser) {
      if (!inviteRedirect) return json(503, { error: "invite_redirect_not_configured" });
      const { data: inviteResult, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
        adminEmail,
        { redirectTo: inviteRedirect },
      );
      if (inviteError || !inviteResult.user?.id) {
        await markFailed(admin, requestId, inviteError?.status === 429 ? "invite_rate_limited" : "invite_failed");
        return json(inviteError?.status === 429 ? 429 : 502, {
          error: inviteError?.status === 429 ? "invite_rate_limited" : "invite_failed",
        });
      }
      authUser = inviteResult.user;
      authUserCreated = true;
      inviteSent = true;
    }

    if (!authUser?.id) return json(502, { error: "auth_user_unavailable" });

    const storedAuthUser = await updateRequest(admin, requestId, {
      auth_user_id: authUser.id,
      auth_user_created: authUserCreated,
      last_error_code: null,
    });
    if (!storedAuthUser) {
      if (authUserCreated) {
        const { error: cleanupError } = await admin.auth.admin.deleteUser(authUser.id);
        if (cleanupError) return json(500, { error: "auth_compensation_pending_retry_same_key" });
      }
      return json(500, { error: "provision_request_auth_link_failed" });
    }

    stage = "complete_company_admin_rpc";
    const { data: completionResult, error: completionError } = await admin.rpc(
      "planner_complete_company_admin_request",
      {
        p_request_id: requestId,
        p_auth_user_id: authUser.id,
        p_auth_user_created: authUserCreated,
      },
    );

    if (completionError || !completionResult?.length) {
      const { data: latestRequest, error: latestRequestError } = await readRequest(admin, requestId);
      if (!latestRequestError && latestRequest?.status === "completed") {
        return completedResponse(latestRequest, inviteSent, true);
      }

      if (authUserCreated && !latestRequestError && latestRequest?.status === "pending") {
        const { data: raceProfile } = await admin
          .from("Usuarios")
          .select("id")
          .eq("email", adminEmail)
          .maybeSingle();
        if (!raceProfile) {
          const { error: cleanupError } = await admin.auth.admin.deleteUser(authUser.id);
          if (!cleanupError) {
            await markFailed(admin, requestId, "company_profile_transaction_failed_compensated");
          } else {
            await updateRequest(admin, requestId, { last_error_code: "auth_compensation_pending" });
            return json(500, { error: "auth_compensation_pending_retry_same_key" });
          }
        }
      }

      if (!latestRequestError && latestRequest?.status === "pending") {
        await updateRequest(admin, requestId, { last_error_code: "company_profile_transaction_failed" });
      }
      return json(409, { error: "company_admin_transaction_failed_retry_same_key" });
    }

    const result = completionResult[0] as { company_id: string; profile_id: string; status: string };
    const finished: ProvisionRequest = {
      ...provision,
      auth_user_id: authUser.id,
      auth_user_created: authUserCreated,
      company_id: result.company_id,
      profile_id: result.profile_id,
      status: "completed",
    };
    return completedResponse(finished, inviteSent);
    } catch (error) {
      console.error(`[provision-company-admin] ${stage}`, error);
      return json(500, { error: "provision_internal_error", stage });
    }
}

function serviceRoleKey(): string | null {
  const legacyKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacyKey) return legacyKey;
  const singleKey = Deno.env.get("SUPABASE_SECRET_KEY");
  if (singleKey) return singleKey;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
    return keys.default ?? null;
  } catch {
    return null;
  }
}

export default {
  fetch: async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") {
      return withCors(request, new Response("ok", { status: 204 }));
    }

    const url = Deno.env.get("SUPABASE_URL");
    const key = serviceRoleKey();
    if (!url || !key) {
      console.error("[provision-company-admin] Missing Supabase URL or service role key");
      return withCors(request, json(500, { error: "service_configuration_missing" }));
    }

    try {
      const admin = createClient(url, key, {
        auth: { autoRefreshToken: false, persistSession: false },
      }) as unknown as AdminApi;
      return withCors(request, await handleRequest(request, admin));
    } catch (error) {
      console.error("[provision-company-admin] client_initialization", error);
      return withCors(request, json(500, {
        error: "provision_internal_error",
        stage: "client_initialization",
      }));
    }
  },
};
