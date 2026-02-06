"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const mpesaCredentialsSchema = z.object({
  environment: z.enum(["sandbox", "production"]),
  consumerKey: z.string().min(1, "Consumer Key is required"),
  consumerSecret: z.string().min(1, "Consumer Secret is required"),
  businessShortcode: z.string().min(1, "Business Shortcode is required"),
  passkey: z.string().min(1, "Passkey is required"),
  accountReference: z.string().optional(),
  transactionDesc: z.string().optional(),
  callbackUrl: z.string().url("Callback URL must be a valid URL").optional().or(z.literal("")),
});

const productSchema = z.object({
  name: z.string().min(1, "Product name is required"),
  priceKes: z.coerce
    .number()
    .int("Price must be a whole number (KES)")
    .positive("Price must be greater than 0"),
});

const paymentLinkSchema = z.object({
  productId: z.string().uuid("Invalid product id"),
});

const getFormValue = (formData: FormData, key: string) =>
  typeof formData.get(key) === "string" ? String(formData.get(key)) : "";

export const saveMpesaCredentials = async (formData: FormData) => {
  const parseResult = mpesaCredentialsSchema.safeParse({
    environment: getFormValue(formData, "environment"),
    consumerKey: getFormValue(formData, "consumerKey"),
    consumerSecret: getFormValue(formData, "consumerSecret"),
    businessShortcode: getFormValue(formData, "businessShortcode"),
    passkey: getFormValue(formData, "passkey"),
    accountReference: getFormValue(formData, "accountReference") || undefined,
    transactionDesc: getFormValue(formData, "transactionDesc") || undefined,
    callbackUrl: getFormValue(formData, "callbackUrl") || undefined,
  });

  if (!parseResult.success) {
    const errorMessage = parseResult.error.issues[0]?.message ?? "Invalid input";
    redirect(`/?status=error&message=${encodeURIComponent(errorMessage)}`);
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("mpesa_credentials").insert({
    environment: parseResult.data.environment,
    consumer_key: parseResult.data.consumerKey,
    consumer_secret: parseResult.data.consumerSecret,
    business_shortcode: parseResult.data.businessShortcode,
    passkey: parseResult.data.passkey,
    account_reference: parseResult.data.accountReference ?? null,
    transaction_desc: parseResult.data.transactionDesc ?? null,
    callback_url: parseResult.data.callbackUrl ?? null,
  });

  if (error) redirect(`/?status=error&message=${encodeURIComponent(error.message)}`);

  revalidatePath("/");
  redirect("/?status=credentials-saved");
};

export const createProduct = async (formData: FormData) => {
  const parseResult = productSchema.safeParse({
    name: getFormValue(formData, "name"),
    priceKes: getFormValue(formData, "priceKes"),
  });

  if (!parseResult.success) {
    const errorMessage = parseResult.error.issues[0]?.message ?? "Invalid input";
    redirect(`/?status=error&message=${encodeURIComponent(errorMessage)}`);
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("products").insert({
    name: parseResult.data.name,
    price_kes: parseResult.data.priceKes,
  });

  if (error) redirect(`/?status=error&message=${encodeURIComponent(error.message)}`);

  revalidatePath("/");
  redirect("/?status=product-created");
};

export const generatePaymentLink = async (formData: FormData) => {
  const parseResult = paymentLinkSchema.safeParse({
    productId: getFormValue(formData, "productId"),
  });

  if (!parseResult.success) {
    const errorMessage = parseResult.error.issues[0]?.message ?? "Invalid input";
    redirect(`/?status=error&message=${encodeURIComponent(errorMessage)}`);
  }

  const supabase = createSupabaseAdminClient();
  const productResult = await supabase
    .from("products")
    .select("id,name,price_kes")
    .eq("id", parseResult.data.productId)
    .maybeSingle();

  if (productResult.error)
    redirect(`/?status=error&message=${encodeURIComponent(productResult.error.message)}`);

  if (!productResult.data)
    redirect(`/?status=error&message=${encodeURIComponent("Product not found")}`);

  const linkInsertResult = await supabase
    .from("payment_links")
    .insert({
      product_id: productResult.data.id,
      product_name_snapshot: productResult.data.name,
      amount_kes_snapshot: productResult.data.price_kes,
      is_active: true,
    })
    .select("id")
    .single();

  if (linkInsertResult.error)
    redirect(
      `/?status=error&message=${encodeURIComponent(linkInsertResult.error.message)}`
    );

  revalidatePath("/");
  redirect(`/?status=link-created&linkId=${encodeURIComponent(linkInsertResult.data.id)}`);
};

