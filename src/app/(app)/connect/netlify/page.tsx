import type { Metadata } from "next";
import { Suspense } from "react";
import { NetlifyConnectPage } from "@/components/app/NetlifyConnectPage";

export const metadata: Metadata = {
  title: "Connect Netlify",
  description: "Connect Netlify to check production, preview, and failed deploys against your rules.",
};

export default function ConnectNetlify() {
  return (
    <Suspense>
      <NetlifyConnectPage />
    </Suspense>
  );
}
