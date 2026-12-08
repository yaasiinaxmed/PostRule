import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckPage } from "@/components/app/CheckPage";

export const metadata: Metadata = {
  title: "Check a change",
  description: "Check a GitHub pull request, commit, or Netlify deploy against the rules learned from past incidents.",
};

export default function Check() {
  return (
    <Suspense>
      <CheckPage />
    </Suspense>
  );
}
