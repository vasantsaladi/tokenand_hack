import { InvestigationView } from "@/components/investigation-view";

export default async function InvestigationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InvestigationView id={id} />;
}
