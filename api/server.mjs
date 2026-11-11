import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const projectRoot = resolve(import.meta.dirname, '..');
loadEnv(resolve(projectRoot, '.env'));

const table = 'planner_company_admin_requests';
const port = Number(process.env.PLANNER_API_PORT || 8000);
const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)?.replace(/\/$/u, '');
const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const inviteRedirects = (process.env.PLANNER_INVITE_REDIRECT_URLS || '')
  .split(/[\n,]/u).map((value) => value.trim()).filter(Boolean);
const allowedOrigins = (process.env.PLANNER_ALLOWED_ORIGINS
  || 'http://localhost:3011,http://localhost:5173,http://127.0.0.1:5173')
  .split(/[\n,]/u).map((value) => value.trim()).filter(Boolean);

function loadEnv(path) {
  let content;
  try {
    content = readFileSync(path, 'utf8');
  } catch {
    return;
  }
  for (const line of content.split(/\r?\n/u)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/u);
    if (!match || match[1].startsWith('#') || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/u, '$2');
  }
}

class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

function send(response, status, body, origin) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8' };
  if (origin && allowedOrigins.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
    headers.Vary = 'Origin';
  }
  response.writeHead(status, headers);
  response.end(JSON.stringify(body));
}

function inviteRedirect(origin) {
  if (!origin) return inviteRedirects[0] || null;
  return inviteRedirects.find((candidate) => {
    try {
      const url = new URL(candidate);
      return url.origin === origin && url.pathname === '/update-password' && !url.search && !url.hash;
    } catch {
      return false;
    }
  }) || null;
}

function samePayload(request, callerId, email, name, logo, location) {
  return request.requested_by === callerId
    && request.admin_email.toLowerCase() === email
    && request.company_name === name
    && request.company_logo === logo
    && request.company_location === location;
}

async function findAuthUserByEmail(admin, email) {
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new ApiError(error.status === 429 ? 429 : 502, 'auth_lookup_failed');
    const user = data.users.find((item) => item.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length < 1000) return null;
  }
  throw new ApiError(503, 'auth_lookup_limit');
}

async function readRequest(admin, id) {
  const { data, error } = await admin.from(table).select('*').eq('id', id).maybeSingle();
  if (error) throw new ApiError(500, 'provision_request_lookup_failed');
  return data;
}

async function updateRequest(admin, id, values) {
  const { error } = await admin.from(table)
    .update({ ...values, updated_at: new Date().toISOString() }).eq('id', id);
  return !error;
}

async function markFailed(admin, id, code) {
  await updateRequest(admin, id, {
    status: 'failed', last_error_code: code, auth_user_id: null, auth_user_created: false,
  });
}

async function parseBody(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 16_384) throw new ApiError(413, 'request_too_large');
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new ApiError(400, 'invalid_json');
  }
}

async function provision(request) {
  let stage = 'configuration';
  try {
    if (!supabaseUrl || !anonKey || !serviceKey) throw new ApiError(500, 'server_configuration_missing');
    const origin = request.headers.origin || '';
    const redirectTo = inviteRedirect(origin);
    if (!redirectTo) throw new ApiError(503, 'invite_redirect_not_configured');

    const authorization = request.headers.authorization || '';
    const token = authorization.match(/^Bearer\s+(.+)$/iu)?.[1];
    if (!token) throw new ApiError(401, 'authenticated_user_required');

    const auth = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    stage = 'auth_user_lookup';
    const { data: authResult, error: authError } = await auth.auth.getUser(token);
    const caller = authResult.user;
    if (authError || !caller?.id || !caller.email) throw new ApiError(401, 'authenticated_user_required');
    const callerEmail = caller.email.trim().toLowerCase();

    stage = 'superadmin_check';
    const { data: profile, error: profileError } = await admin.from('Usuarios')
      .select('id,rol').eq('email', callerEmail).maybeSingle();
    if (profileError) throw new ApiError(500, 'superadmin_lookup_failed');
    if (profile?.rol !== 'SUPERADMIN') throw new ApiError(403, 'superadmin_required');

    stage = 'request_validation';
    const payload = await parseBody(request);
    const id = String(payload.idempotencyKey || '').trim().toLowerCase();
    const email = String(payload.adminEmail || '').trim().toLowerCase();
    const name = String(payload.companyName || '').trim();
    const logo = payload.companyLogo == null || payload.companyLogo === '' ? null : String(payload.companyLogo).trim();
    const location = payload.companyLocation == null || payload.companyLocation === '' ? null : String(payload.companyLocation).trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(id)) {
      throw new ApiError(400, 'valid_idempotency_key_required');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) throw new ApiError(400, 'valid_admin_email_required');
    if (!name || name.length > 120) throw new ApiError(400, 'company_name_required_max_120');
    if ((logo && logo.length > 200) || (location && location.length > 160)) {
      throw new ApiError(400, 'company_field_too_long_or_invalid');
    }

    stage = 'idempotency_lookup';
    let provisionRequest = await readRequest(admin, id);
    if (provisionRequest && !samePayload(provisionRequest, caller.id, email, name, logo, location)) {
      throw new ApiError(409, 'idempotency_key_payload_mismatch');
    }
    if (provisionRequest?.status === 'completed') {
      return { status: 'completed', companyId: provisionRequest.company_id,
        adminProfileId: provisionRequest.profile_id, inviteSent: false };
    }
    if (provisionRequest?.status === 'failed') {
      const reset = await updateRequest(admin, id, {
        status: 'pending', last_error_code: null, auth_user_id: null, auth_user_created: false,
      });
      if (!reset) throw new ApiError(500, 'provision_request_retry_reset_failed');
      provisionRequest = await readRequest(admin, id);
    }
    if (!provisionRequest) {
      const { data, error } = await admin.from(table).insert({
        id, requested_by: caller.id, admin_email: email, company_name: name,
        company_logo: logo, company_location: location, status: 'pending',
      }).select('*').single();
      if (error) {
        provisionRequest = await readRequest(admin, id);
        if (!provisionRequest) throw new ApiError(500, 'provision_request_create_failed');
      } else provisionRequest = data;
    }

    stage = 'admin_profile_lookup';
    const { data: existingProfiles, error: existingProfileError } = await admin.from('Usuarios')
      .select('id').eq('email', email).limit(1);
    if (existingProfileError) throw new ApiError(500, 'planner_profile_lookup_failed');
    if (existingProfiles?.length) throw new ApiError(409, 'planner_profile_already_exists');

    stage = 'admin_auth_user_lookup';
    let authUser = null;
    let authUserCreated = Boolean(provisionRequest.auth_user_created);
    let inviteSent = false;
    if (provisionRequest.auth_user_id) {
      const { data, error } = await admin.auth.admin.getUserById(provisionRequest.auth_user_id);
      if (error) throw new ApiError(502, 'auth_lookup_failed');
      authUser = data.user;
    }
    if (!authUser) authUser = await findAuthUserByEmail(admin, email);

    if (!authUser) {
      stage = 'invite_admin';
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
      if (error || !data.user?.id) {
        const code = error?.status === 429 ? 'invite_rate_limited' : 'invite_failed';
        await markFailed(admin, id, code);
        throw new ApiError(error?.status === 429 ? 429 : 502, code);
      }
      authUser = data.user;
      authUserCreated = true;
      inviteSent = true;
    } else if (!authUser.email_confirmed_at && !authUserCreated) {
      stage = 'invite_admin';
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
      if (error || !data.user?.id) {
        const code = error?.status === 429 ? 'invite_rate_limited' : 'invite_resend_failed';
        throw new ApiError(error?.status === 429 ? 429 : 502, code);
      }
      authUser = data.user;
      inviteSent = true;
    }

    if (!authUser?.id) throw new ApiError(502, 'auth_user_unavailable');
    const linked = await updateRequest(admin, id, {
      auth_user_id: authUser.id, auth_user_created: authUserCreated, last_error_code: null,
    });
    if (!linked) throw new ApiError(500, 'provision_request_auth_link_failed');

    stage = 'complete_company_admin_rpc';
    const { data: result, error: rpcError } = await admin.rpc('planner_complete_company_admin_request', {
      p_request_id: id, p_auth_user_id: authUser.id, p_auth_user_created: authUserCreated,
    });
    if (rpcError || !result?.length) {
      if (authUserCreated) {
        const { error: deleteError } = await admin.auth.admin.deleteUser(authUser.id);
        if (deleteError) {
          await updateRequest(admin, id, { last_error_code: 'auth_compensation_pending' });
          throw new ApiError(500, 'auth_compensation_pending_retry_same_key');
        }
      }
      await markFailed(admin, id, 'company_admin_transaction_failed');
      throw new ApiError(409, 'company_admin_transaction_failed_retry_same_key');
    }
    return { status: 'completed', companyId: result[0].company_id,
      adminProfileId: result[0].profile_id, inviteSent };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error(`[Planner provision-company-admin] ${stage}:`, error);
    throw new ApiError(500, `provision_internal_error_${stage}`);
  }
}

const server = createServer(async (request, response) => {
  const origin = request.headers.origin || '';
  if (origin && !allowedOrigins.includes(origin)) {
    send(response, 403, { error: 'origin_not_allowed' }, '');
    return;
  }
  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    });
    response.end();
    return;
  }
  if (request.url !== '/provision-company-admin' || request.method !== 'POST') {
    send(response, 404, { error: 'not_found' }, origin);
    return;
  }
  try {
    send(response, 201, await provision(request), origin);
  } catch (error) {
    send(response, error.status || 500, { error: error.code || 'provision_internal_error' }, origin);
  }
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`Planner API escuchando en http://127.0.0.1:${port}\n`);
});
