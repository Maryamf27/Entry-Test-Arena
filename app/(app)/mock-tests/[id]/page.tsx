import type { Metadata } from "next";
import { MockInstructions } from "@/components/mock-tests/instructions";

export const metadata: Metadata = { title: "Examination Instructions" };

export default async function Page({ params }: PageProps<"/mock-tests/[id]">) {
  const { id } = await params;
  return <MockInstructions testId={id} />;
}
