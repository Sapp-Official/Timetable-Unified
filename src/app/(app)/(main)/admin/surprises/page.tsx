import type { Metadata } from "next";
import { SurprisesScreen } from "@/components/admin/SurprisesScreen";

export const metadata: Metadata = { title: "Surprises" };

export default function AdminSurprisesPage() {
  return <SurprisesScreen />;
}
