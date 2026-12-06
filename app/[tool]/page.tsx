import { notFound } from "next/navigation";
import { tools } from "../../lib/tools";
import { Shell } from "../../components/shell";
export function generateStaticParams() {
  return tools.map(([tool]) => ({ tool }));
}
export const dynamicParams = false;
export async function generateMetadata({
  params,
}: {
  params: Promise<{ tool: string }>;
}) {
  const { tool } = await params;
  const page = tools.find(([id]) => id === tool);
  return page
    ? {
        title: page[1],
        description: page[2],
        alternates: { canonical: "/" + tool },
        openGraph: {
          title: page[1] + " | Pic Converter",
          description: page[2],
        },
      }
    : {};
}
export default async function Tool({
  params,
}: {
  params: Promise<{ tool: string }>;
}) {
  const { tool } = await params;
  const page = tools.find(([id]) => id === tool);
  if (!page) notFound();
  return <Shell route={page[0]} />;
}
