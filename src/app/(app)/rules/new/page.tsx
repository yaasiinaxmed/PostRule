import type { Metadata } from "next";
import { NewRulePage } from "@/components/app/NewRulePage";

export const metadata: Metadata = {
  title: "Add an incident",
  description: "Describe something that broke and turn it into a rule.",
};

export default function NewRule() {
  return <NewRulePage />;
}
