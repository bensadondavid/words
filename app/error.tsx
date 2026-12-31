"use client";

import { PageStatus } from "@/components/layout/PageStatus";

export default function PageError({ retry }: { retry: () => void }) {
  return <PageStatus retry={retry} />;
}
