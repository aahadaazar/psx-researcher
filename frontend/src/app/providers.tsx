"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useState } from "react";
import { configureAccessTokenGetter } from "@/lib/api/client";

function ApiAuthBridge() {
  const { getToken } = useAuth();

  useEffect(() => {
    configureAccessTokenGetter(() => getToken());
    return () => configureAccessTokenGetter(null);
  }, [getToken]);

  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return (
    <ClerkProvider>
      <QueryClientProvider client={queryClient}>
        <ApiAuthBridge />
        {children}
      </QueryClientProvider>
    </ClerkProvider>
  );
}
