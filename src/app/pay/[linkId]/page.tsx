import { notFound } from "next/navigation";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PayForm } from "@/components/pay/pay-form";

export const dynamic = "force-dynamic";

export default async function PayLinkPage({
  params,
}: {
  params: Promise<{ linkId: string }> | { linkId: string };
}) {
  const resolvedParams = await params;
  const paymentLinkId = resolvedParams.linkId;

  const supabase = createSupabaseAdminClient();

  const [linkResult] = await Promise.all([
    supabase
      .from("payment_links")
      .select("id,product_name_snapshot,amount_kes_snapshot,is_active,created_at")
      .eq("id", paymentLinkId)
      .maybeSingle(),
  ]);

  if (linkResult.error) notFound();
  if (!linkResult.data) notFound();
  if (!linkResult.data.is_active) notFound();

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10 sm:px-6">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-medium text-zinc-600">Local Pay</p>
          <h1 className="text-balance text-3xl font-semibold tracking-tight">
            Pay for {linkResult.data.product_name_snapshot}
          </h1>
          <p className="text-sm text-zinc-600">
            Amount:{" "}
            <span className="font-semibold text-zinc-900">
              KES {linkResult.data.amount_kes_snapshot}
            </span>
          </p>
        </header>

        <section
          aria-label="Pay with M-Pesa"
          className="rounded-2xl border border-zinc-200 bg-white p-6"
        >
          <div className="flex flex-col gap-4">
            <p className="text-sm text-zinc-700">
              Enter your M-Pesa phone number and tap{" "}
              <span className="font-medium">Pay Now</span>. You will receive a
              prompt on your phone to complete the payment.
            </p>
            <PayForm paymentLinkId={paymentLinkId} />
          </div>
        </section>
      </div>
    </div>
  );
}

