import { AlertTriangle } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { useServerFn } from "@tanstack/react-start";

import { createDepositCheckout } from "@/lib/payments.functions";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";

export function DepositEmbeddedCheckout({ planId, returnUrl }: { planId: string; returnUrl: string }) {
  const createCheckout = useServerFn(createDepositCheckout);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const fetchClientSecret = useCallback(async (): Promise<string> => {
    try {
      const result = await createCheckout({
        data: { planId, returnUrl, environment: getStripeEnvironment() },
      });
      if ("error" in result) throw new Error(result.error);
      if (!result.clientSecret) throw new Error("Stripe did not return a client secret");
      return result.clientSecret;
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "Checkout could not open");
      throw error;
    }
  }, [createCheckout, planId, returnUrl]);
  const checkoutOptions = useMemo(() => ({ fetchClientSecret }), [fetchClientSecret]);

  return (
    <div>
      {checkoutError && <p role="alert" className="flex items-start gap-2 mb-3 rounded-2xl border border-destructive bg-card p-4 text-base text-destructive"><AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />{checkoutError}</p>}
      <div id="checkout" className="overflow-hidden rounded-2xl bg-card">
        <EmbeddedCheckoutProvider stripe={getStripe()} options={checkoutOptions}>
          <EmbeddedCheckout />
        </EmbeddedCheckoutProvider>
      </div>
    </div>
  );
}
