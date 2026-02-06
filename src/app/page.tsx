import Link from "next/link";

import {
  createProduct,
  generatePaymentLink,
  saveMpesaCredentials,
} from "@/app/actions/payment-link-actions";
import { getPaymentLinkUrl } from "@/lib/payment-links/get-payment-link-url";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

const getStringParam = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default async function Home({
  searchParams,
}: {
  searchParams?: Promise<SearchParams> | SearchParams;
}) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const status = getStringParam(resolvedSearchParams.status);
  const message = getStringParam(resolvedSearchParams.message);
  const createdLinkId = getStringParam(resolvedSearchParams.linkId);

  const supabase = createSupabaseAdminClient();

  const [credentialsResult, productsResult, linksResult] = await Promise.all([
    supabase
      .from("mpesa_credentials")
      .select("created_at,environment,business_shortcode")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("products")
      .select("id,created_at,name,price_kes")
      .order("created_at", { ascending: false }),
    supabase
      .from("payment_links")
      .select("id,created_at,product_name_snapshot,amount_kes_snapshot,is_active")
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  const credentials = credentialsResult.data ?? null;
  const products = productsResult.data ?? [];
  const links = linksResult.data ?? [];

  const createdLinkUrl = createdLinkId
    ? getPaymentLinkUrl({ paymentLinkId: createdLinkId })
    : null;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-medium text-zinc-600">Local Pay</p>
          <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
            M-Pesa (Kenya) Payment Link Generator
          </h1>
          <p className="max-w-2xl text-pretty text-sm text-zinc-600 sm:text-base">
            Store your Daraja credentials, create products, and generate
            shareable payment links.
          </p>
        </header>

        {(status || message || createdLinkUrl) && (
          <section
            aria-label="Status message"
            className="rounded-2xl border border-zinc-200 bg-white p-4"
          >
            <div className="flex flex-col gap-1">
              {status === "error" ? (
                <p className="text-sm font-medium text-red-700">Error</p>
              ) : (
                <p className="text-sm font-medium text-emerald-700">
                  {status === "credentials-saved" && "Credentials saved"}
                  {status === "product-created" && "Product created"}
                  {status === "link-created" && "Payment link generated"}
                </p>
              )}
              {message && <p className="text-sm text-zinc-700">{message}</p>}
              {createdLinkUrl && (
                <div className="mt-2 flex flex-col gap-2">
                  <p className="text-sm text-zinc-700">
                    Share this link with your customer:
                  </p>
                  <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="break-all font-mono text-xs text-zinc-800">
                      {createdLinkUrl}
                    </p>
                    <Link
                      href={createdLinkUrl}
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-zinc-950 px-3 text-sm font-medium text-white hover:bg-zinc-800"
                      aria-label="Open the generated payment link"
                    >
                      Open link
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section
            aria-label="M-Pesa credentials"
            className="rounded-2xl border border-zinc-200 bg-white p-6"
          >
            <div className="mb-5 flex flex-col gap-1">
              <h2 className="text-lg font-semibold">1) M-Pesa API Credentials</h2>
              <p className="text-sm text-zinc-600">
                {credentials ? (
                  <>
                    Latest saved:{" "}
                    <span className="font-medium">{credentials.environment}</span>{" "}
                    / shortcode{" "}
                    <span className="font-medium">
                      {credentials.business_shortcode}
                    </span>
                  </>
                ) : (
                  "No credentials saved yet."
                )}
              </p>
            </div>

            <form action={saveMpesaCredentials} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="environment"
                    className="text-sm font-medium text-zinc-800"
                  >
                    Environment
                  </label>
                  <select
                    id="environment"
                    name="environment"
                    className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                    defaultValue="sandbox"
                  >
                    <option value="sandbox">Sandbox</option>
                    <option value="production">Production</option>
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="businessShortcode"
                    className="text-sm font-medium text-zinc-800"
                  >
                    Business Shortcode
                  </label>
                  <input
                    id="businessShortcode"
                    name="businessShortcode"
                    inputMode="numeric"
                    autoComplete="off"
                    className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                    placeholder="e.g. 174379"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="consumerKey"
                    className="text-sm font-medium text-zinc-800"
                  >
                    Consumer Key
                  </label>
                  <input
                    id="consumerKey"
                    name="consumerKey"
                    autoComplete="off"
                    className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                    placeholder="From Daraja portal"
                    required
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="consumerSecret"
                    className="text-sm font-medium text-zinc-800"
                  >
                    Consumer Secret
                  </label>
                  <input
                    id="consumerSecret"
                    name="consumerSecret"
                    type="password"
                    autoComplete="off"
                    className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                    placeholder="From Daraja portal"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="passkey"
                    className="text-sm font-medium text-zinc-800"
                  >
                    Lipa Na M-Pesa Passkey
                  </label>
                  <input
                    id="passkey"
                    name="passkey"
                    type="password"
                    autoComplete="off"
                    className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                    placeholder="Used for STK password"
                    required
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="callbackUrl"
                    className="text-sm font-medium text-zinc-800"
                  >
                    Callback URL (optional)
                  </label>
                  <input
                    id="callbackUrl"
                    name="callbackUrl"
                    autoComplete="off"
                    className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                    placeholder="https://your-domain.com/api/mpesa/callback"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="accountReference"
                    className="text-sm font-medium text-zinc-800"
                  >
                    Account Reference (optional)
                  </label>
                  <input
                    id="accountReference"
                    name="accountReference"
                    autoComplete="off"
                    className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                    placeholder="e.g. LOCALPAY"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="transactionDesc"
                    className="text-sm font-medium text-zinc-800"
                  >
                    Transaction Description (optional)
                  </label>
                  <input
                    id="transactionDesc"
                    name="transactionDesc"
                    autoComplete="off"
                    className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                    placeholder="e.g. Purchase"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800"
                aria-label="Save M-Pesa API credentials"
              >
                Save credentials
              </button>
            </form>
          </section>

          <section
            aria-label="Products and link generation"
            className="rounded-2xl border border-zinc-200 bg-white p-6"
          >
            <div className="mb-5 flex flex-col gap-1">
              <h2 className="text-lg font-semibold">
                2) Product + 3) Payment Link
              </h2>
              <p className="text-sm text-zinc-600">
                Create a product with a KES price, then generate a payment link.
              </p>
            </div>

            <form action={createProduct} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="name"
                    className="text-sm font-medium text-zinc-800"
                  >
                    Product name
                  </label>
                  <input
                    id="name"
                    name="name"
                    className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                    placeholder="e.g. Premium Plan"
                    required
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="priceKes"
                    className="text-sm font-medium text-zinc-800"
                  >
                    Price (KES)
                  </label>
                  <input
                    id="priceKes"
                    name="priceKes"
                    inputMode="numeric"
                    className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                    placeholder="e.g. 500"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800"
                aria-label="Create product"
              >
                Create product
              </button>
            </form>

            <div className="my-6 h-px w-full bg-zinc-200" />

            <form action={generatePaymentLink} className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="productId"
                  className="text-sm font-medium text-zinc-800"
                >
                  Select product
                </label>
                <select
                  id="productId"
                  name="productId"
                  className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
                  defaultValue={products[0]?.id ?? ""}
                  required
                >
                  {products.length === 0 ? (
                    <option value="" disabled>
                      Create a product first
                    </option>
                  ) : (
                    products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} — KES {product.price_kes}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <button
                type="submit"
                disabled={products.length === 0}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                aria-label="Generate payment link"
              >
                Generate payment link
              </button>
            </form>
          </section>
        </div>

        <section
          aria-label="Recent payment links"
          className="rounded-2xl border border-zinc-200 bg-white p-6"
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold">Recent payment links</h2>
            <p className="text-sm text-zinc-600">{links.length} shown</p>
          </div>

          {links.length === 0 ? (
            <p className="text-sm text-zinc-600">
              No links yet. Generate one above.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {links.map((link) => {
                const url = getPaymentLinkUrl({ paymentLinkId: link.id });
                return (
                  <li
                    key={link.id}
                    className="rounded-xl border border-zinc-200 bg-zinc-50 p-4"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-col gap-1">
                        <p className="text-sm font-medium text-zinc-900">
                          {link.product_name_snapshot} — KES {link.amount_kes_snapshot}
                        </p>
                        <p className="break-all font-mono text-xs text-zinc-700">
                          {url}
                        </p>
                      </div>
                      <Link
                        href={url}
                        className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
                        aria-label={`Open payment link for ${link.product_name_snapshot}`}
                      >
                        View
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
