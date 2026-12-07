import { DEPOSIT_AMOUNT, SERVICE_FEE } from "./deposit-rules";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export async function storePendingDeposit(requestId: string, checkoutSessionId: string): Promise<boolean> {
  const supabaseAdmin = await admin();
  const { data: existing, error: readError } = await supabaseAdmin
    .from("deposits")
    .select("status")
    .eq("request_id", requestId)
    .maybeSingle();
  if (readError) throw readError;
  if (existing?.status === "succeeded" || existing?.status === "refunded") return false;

  const { error } = await supabaseAdmin.from("deposits").upsert({
    request_id: requestId,
    amount: DEPOSIT_AMOUNT,
    service_fee: SERVICE_FEE,
    stripe_payment_id: checkoutSessionId,
    status: "pending",
    refunded_at: null,
  }, { onConflict: "request_id" });
  if (error) throw error;
  return true;
}

export async function storeSucceededDeposit(requestId: string, stripePaymentId: string): Promise<void> {
  const supabaseAdmin = await admin();
  const { data: existing, error: readError } = await supabaseAdmin
    .from("deposits")
    .select("status")
    .eq("request_id", requestId)
    .maybeSingle();
  if (readError) throw readError;
  if (existing?.status === "refunded") return;

  const { error } = await supabaseAdmin.from("deposits").upsert({
    request_id: requestId,
    amount: DEPOSIT_AMOUNT,
    service_fee: SERVICE_FEE,
    stripe_payment_id: stripePaymentId,
    status: "succeeded",
  }, { onConflict: "request_id" });
  if (error) throw error;
}

export async function storeFailedDeposit(requestId: string, stripePaymentId: string): Promise<void> {
  const supabaseAdmin = await admin();
  const { data: existing, error: readError } = await supabaseAdmin
    .from("deposits")
    .select("status")
    .eq("request_id", requestId)
    .maybeSingle();
  if (readError) throw readError;
  if (existing?.status === "succeeded" || existing?.status === "refunded") return;

  const { error } = await supabaseAdmin.from("deposits").upsert({
    request_id: requestId,
    amount: DEPOSIT_AMOUNT,
    service_fee: SERVICE_FEE,
    stripe_payment_id: stripePaymentId,
    status: "failed",
  }, { onConflict: "request_id" });
  if (error) throw error;
}
