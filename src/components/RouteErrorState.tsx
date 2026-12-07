import { useEffect } from "react";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { WifiOff } from "lucide-react";
import { reportLovableError } from "@/lib/lovable-error-reporting";

export function RouteErrorState({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const queryReset = useQueryErrorResetBoundary();
  useEffect(() => {
    reportLovableError(error, { boundary: "route_error_state" });
    queryReset.reset();
  }, [error, queryReset]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <WifiOff className="size-10 text-muted-foreground" aria-hidden="true" />
      <p role="alert" className="mt-4 text-lg text-foreground">Something went wrong. Check your connection and try again.</p>
      <button
        type="button"
        onClick={() => { router.invalidate(); reset(); }}
        className="mt-5 flex min-h-12 w-full items-center justify-center rounded-2xl bg-cta font-semibold text-cta-foreground"
      >
        Try again
      </button>
    </main>
  );
}
