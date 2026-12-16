import type { Metadata } from "next";
import { SpaceView } from "@/components/spaces/space-view";

export const metadata: Metadata = { title: "Space" };

// params is a Promise in Next 16
export default async function SpacePage({ params }: PageProps<"/spaces/[spaceId]">) {
  const { spaceId } = await params;
  return <SpaceView spaceId={spaceId} />;
}
