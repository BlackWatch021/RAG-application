import type { Metadata } from "next";
import { SpacesView } from "@/components/spaces/spaces-view";

export const metadata: Metadata = { title: "Your spaces" };

export default function SpacesPage() {
  return <SpacesView />;
}
