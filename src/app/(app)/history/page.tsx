import type { Metadata } from "next";
import { HistoryPage } from "@/components/app/HistoryPage";

export const metadata: Metadata = {
  title: "History",
  description: "Every change PostRule has checked, with its result and matched rules.",
};

export default function History() {
  return <HistoryPage />;
}
