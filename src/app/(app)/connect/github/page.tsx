import type { Metadata } from "next";
import { Suspense } from "react";
import { GitHubConnectPage } from "@/components/app/GitHubConnectPage";

export const metadata: Metadata = {
  title: "Connect GitHub",
  description: "Connect GitHub to check private repositories, pull requests, and commits.",
};

export default function ConnectGitHub() {
  return (
    <Suspense>
      <GitHubConnectPage />
    </Suspense>
  );
}
