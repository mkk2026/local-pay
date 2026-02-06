import { NextRequest, NextResponse } from "next/server";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    console.error("Failed to parse M-Pesa callback body as JSON");
    return NextResponse.json({ ok: true });
  }

  console.log("Received M-Pesa callback", JSON.stringify(body, null, 2));

  const raw = body as {
    Body?: {
      stkCallback?: {
        CheckoutRequestID?: string;
        ResultCode?: number;
        ResultDesc?: string;
        CallbackMetadata?: {
          Item?: Array<{ Name?: string; Value?: unknown }>;
        };
      };
    };
  };

  const stkCallback = raw.Body?.stkCallback;
  const checkoutRequestId = stkCallback?.CheckoutRequestID;
  const resultCode = stkCallback?.ResultCode;

  if (!checkoutRequestId) {
    console.error("M-Pesa callback missing CheckoutRequestID");
    return NextResponse.json({ ok: true });
  }

  const items = stkCallback.CallbackMetadata?.Item ?? [];
  const findItem = (name: string) =>
    items.find((item) => item.Name === name)?.Value;

  const receiptNumber = (findItem("MpesaReceiptNumber") ??
    findItem("M-PesaReceiptNumber")) as string | undefined;
  const phoneNumber = findItem("PhoneNumber") as string | number | undefined;

  const status = resultCode === 0 ? "completed" : "failed";

  try {
    const supabase = createSupabaseAdminClient();

    const { error } = await supabase
      .from("transactions")
      .update({
        status,
        mpesa_receipt_number: receiptNumber ?? null,
        gateway_response: raw,
        customer_phone: phoneNumber?.toString() ?? undefined,
      })
      .eq("checkout_request_id", checkoutRequestId);

    if (error) {
      console.error("Error updating transaction from M-Pesa callback", error);
    } else {
      console.log(
        `Updated transaction for CheckoutRequestID=${checkoutRequestId} to status=${status}`
      );
    }
  } catch (error) {
    console.error("Unexpected error handling M-Pesa callback", error);
  }

  return NextResponse.json({ ok: true });
}

export async function GET() {
  // M-Pesa callbacks are POST-only; respond 200 for any accidental GET.
  return NextResponse.json({ ok: true });
}

