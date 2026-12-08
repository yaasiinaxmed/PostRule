import type { Metadata } from "next";
import { RulesPage } from "@/components/app/RulesPage";

export const metadata: Metadata = {
  title: "Rules",
  description: "Rules learned from past incidents. Turn them on or off, or delete them.",
};

export default function Rules() {
  return <RulesPage />;
}
