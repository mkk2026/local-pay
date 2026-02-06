import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const requestBodySchema = z.object({
  paymentLinkId: z.string().uuid("Invalid paymentLinkId"),
  customerPhone: z
    .string()
    .min(10, "Customer phone is required")
    .regex(/^\d+$/, "Customer phone must be numeric"),
});

const getMpesaBaseUrl = () =>
  process.env.MPESA_BASE_URL?.replace(/\/+$/, "") ||
  "https://sandbox.safaricom.co.ke";

const getCallbackUrl = () =>
  process.env.MPESA_CALLBACK_URL ||
  `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/api/mpesa/callback`;

const formatTimestamp = () => {
  const iso = new Date().toISOString().replace(/\D/g, "");
  return iso.slice(0, 14);
};

const buildPassword = (shortcode: string, passkey: string, timestamp: string) => {
  const plain = `${shortcode}${passkey}${timestamp}`;
  return Buffer.from(plain).toString("base64");
};

export async function POST(request: NextRequest) {
  try {
    const json = await request.json().catch(() => null);
    const parseResult = requestBodySchema.safeParse(json);

    if (!parseResult.success) {
      const message =
        parseResult.error.issues[0]?.message ?? "Invalid request payload";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const { paymentLinkId, customerPhone } = parseResult.data;

    const supabase = createSupabaseAdminClient();

    const [linkResult, credentialsResult] = await Promise.all([
      supabase
        .from("payment_links")
        .select("id,product_name_snapshot,amount_kes_snapshot")
        .eq("id", paymentLinkId)
        .maybeSingle(),
      supabase
        .from("mpesa_credentials")
        .select(
          "business_shortcode,passkey,consumer_key,consumer_secret,account_reference,transaction_desc,callback_url"
        )
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (linkResult.error) {
      console.error("Error fetching payment_link", linkResult.error);
      return NextResponse.json(
        { error: "Failed to load payment link" },
        { status: 500 }
      );
    }

    if (!linkResult.data) {
      return NextResponse.json({ error: "Payment link not found" }, { status: 404 });
    }

    if (credentialsResult.error) {
      console.error("Error fetching mpesa_credentials", credentialsResult.error);
      return NextResponse.json(
        { error: "Failed to load M-Pesa credentials" },
        { status: 500 }
      );
    }

    if (!credentialsResult.data) {
      return NextResponse.json(
        { error: "M-Pesa credentials not configured" },
        { status: 400 }
      );
    }

    const credentials = credentialsResult.data;
    const baseUrl = getMpesaBaseUrl();
    const callbackUrl = credentials.callback_url || getCallbackUrl();

    const authHeader = `Basic ${Buffer.from(
      `${credentials.consumer_key}:${credentials.consumer_secret}`
    ).toString("base64")}`;

    const oauthResponse = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: "GET",
        headers: {
          Authorization: authHeader,
        },
      }
    );

    if (!oauthResponse.ok) {
      const text = await oauthResponse.text().catch(() => "");
      console.error("Failed to get M-Pesa OAuth token", oauthResponse.status, text);
      return NextResponse.json(
        { error: "Failed to authenticate with M-Pesa" },
        { status: 502 }
      );
    }

    const oauthJson = (await oauthResponse.json().catch(() => null)) as
      | { access_token?: string }
      | null;

    if (!oauthJson?.access_token) {
      console.error("OAuth response missing access_token", oauthJson);
      return NextResponse.json(
        { error: "Failed to authenticate with M-Pesa" },
        { status: 502 }
      );
    }

    const timestamp = formatTimestamp();
    const password = buildPassword(
      credentials.business_shortcode,
      credentials.passkey,
      timestamp
    );

    const amount = linkResult.data.amount_kes_snapshot;
    const accountReference =
      credentials.account_reference ??
      linkResult.data.product_name_snapshot.slice(0, 12).toUpperCase();
    const transactionDesc =
      credentials.transaction_desc ??
      `Payment for ${linkResult.data.product_name_snapshot}`.slice(0, 60);

    const stkBody = {
      BusinessShortCode: credentials.business_shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: customerPhone,
      PartyB: credentials.business_shortcode,
      PhoneNumber: customerPhone,
      CallBackURL: callbackUrl,
      AccountReference: accountReference,
      TransactionDesc: transactionDesc,
    };

    const stkResponse = await fetch(
      `${baseUrl}/mpesa/stkpush/v1/processrequest`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${oauthJson.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(stkBody),
      }
    );

    const stkJson = (await stkResponse.json().catch(async () => {
      const fallbackText = await stkResponse.text().catch(() => "");
      return { raw: fallbackText };
    })) as Record<string, unknown>;

    if (!stkResponse.ok) {
      console.error("STK push error", stkResponse.status, stkJson);
      await supabase.from("transactions").insert({
        payment_link_id: paymentLinkId,
        customer_phone: customerPhone,
        amount,
        status: "failed",
        gateway_response: stkJson,
      });

      return NextResponse.json(
        { error: "Failed to initiate M-Pesa payment" },
        { status: 502 }
      );
    }

    const checkoutRequestId =
      (stkJson.CheckoutRequestID as string | undefined) ?? null;

    await supabase.from("transactions").insert({
      payment_link_id: paymentLinkId,
      customer_phone: customerPhone,
      amount,
      status: "initiated",
      checkout_request_id: checkoutRequestId,
      gateway_response: stkJson,
    });

    return NextResponse.json(
      {
        message:
          "Payment initiated. Check your phone for an M-Pesa prompt to complete the payment.",
        mpesa: stkJson,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Unexpected error in /api/mpesa/stk-push", error);
    return NextResponse.json(
      { error: "Unexpected server error" },
      { status: 500 }
    );
  }
}

