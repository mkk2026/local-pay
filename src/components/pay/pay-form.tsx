'use client';

import { useState } from "react";

type PayFormProps = {
  paymentLinkId: string;
};

export const PayForm = ({ paymentLinkId }: PayFormProps) => {
  const [customerPhone, setCustomerPhone] = useState<string>("254");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSubmitting) return;

    setIsSubmitting(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/mpesa/stk-push", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          paymentLinkId,
          customerPhone,
        }),
      });

      if (!response.ok) {
        const json = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        const message = json?.error ?? "Failed to initiate payment.";
        setErrorMessage(message);
        setIsSubmitting(false);
        return;
      }

      setSuccessMessage(
        "Payment initiated! Check your phone for an M-Pesa prompt to complete the payment."
      );
    } catch (error) {
      console.error("Error calling /api/mpesa/stk-push", error);
      setErrorMessage("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4"
      aria-label="Initiate M-Pesa payment"
    >
      <div className="flex flex-col gap-2">
        <label
          htmlFor="customerPhone"
          className="text-sm font-medium text-zinc-800"
        >
          M-Pesa phone number
        </label>
        <input
          id="customerPhone"
          name="customerPhone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-950 focus:ring-2"
          placeholder="e.g. 2547XXXXXXXX"
          value={customerPhone}
          onChange={(event) => setCustomerPhone(event.target.value)}
          required
        />
        <p className="text-xs text-zinc-500">
          Use the international format starting with 254.
        </p>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
        aria-label="Pay now with M-Pesa"
      >
        {isSubmitting ? "Initiating payment..." : "Pay Now"}
      </button>

      {successMessage && (
        <p className="text-sm font-medium text-emerald-700">{successMessage}</p>
      )}

      {errorMessage && (
        <p className="text-sm font-medium text-red-700">{errorMessage}</p>
      )}
    </form>
  );
};

