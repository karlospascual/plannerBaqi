import { supabase } from "../../utils/supabase/client";

export type ProvisionCompanyAdminInput = {
  adminEmail: string;
  companyName: string;
  companyLogo?: string | null;
  companyLocation?: string | null;
};

export type ProvisionCompanyAdminResult = {
  status: "completed";
  companyId: string;
  adminProfileId: string;
  inviteSent: boolean;
};

export async function provisionCompanyAdmin(
  input: ProvisionCompanyAdminInput,
  idempotencyKey: string,
): Promise<ProvisionCompanyAdminResult> {
  const { data: sessionResult, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionResult.session?.access_token;
  if (sessionError || !accessToken) throw new Error("auth_missing_credentials");

  let response: Response;
  try {
    response = await fetch("/api/provision-company-admin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ ...input, idempotencyKey }),
    });
  } catch {
    throw new Error("service_unavailable");
  }

  const body = await response.json().catch(() => null) as {
    status?: unknown;
    companyId?: unknown;
    adminProfileId?: unknown;
    inviteSent?: unknown;
    error?: unknown;
    stage?: unknown;
  } | null;
  if (!response.ok) {
    if (body?.error === "provision_internal_error" && typeof body.stage === "string") {
      throw new Error(`provision_internal_error_${body.stage}`);
    }
    if (typeof body?.error === "string") throw new Error(body.error);
    throw new Error(`service_http_${response.status}`);
  }
  const data = body;
  if (!data || data.status !== "completed") throw new Error("invalid_service_response");
  return data as ProvisionCompanyAdminResult;
}
