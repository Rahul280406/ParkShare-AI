import type { Metadata } from "next";
import { SpaceForm } from "@/components/owner/space-form";
import { PageHeader } from "@/components/ui/display";

export const metadata: Metadata = { title: "Add a parking space" };

export default function NewSpace() {
  return <><PageHeader title="Add a parking space">Only list a space you own or are allowed to share.</PageHeader><SpaceForm /></>;
}
