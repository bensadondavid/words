import type { Instrumentation } from "next";

// Keep paths templated: request URLs, query strings and exceptions may contain private data.
export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context,
) => {
  console.error(
    JSON.stringify({
      event: "request.error",
      route: context.routePath,
      method: request.method,
      digest:
        error instanceof Error &&
        "digest" in error &&
        typeof error.digest === "string"
          ? error.digest
          : undefined,
    }),
  );
};
