import type { Metadata } from "next";
import { BrandGallery } from "@/components/brand/BrandGallery";

export const metadata: Metadata = {
  title: "Brand",
  description: "PostRule logo marks, palette, and verdict badges.",
};

export default function BrandPage() {
  return <BrandGallery />;
}
