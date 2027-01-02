import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PillarPage } from "@/components/public/pillar-page";
import { PILLAR_CONTENT } from "@/lib/constants/pillar-content";
import { PILLARS } from "@/lib/constants/pillars";

type Props = { params: Promise<{ slug: string }> };

/** Six fixed pages. Any other address shows "not found". */
export const dynamicParams = false;
export const generateStaticParams = () => PILLARS.map(({ slug }) => ({ slug }));

const find = async ({ params }: Props) => {
  const { slug } = await params;
  return PILLARS.find((p) => p.slug === slug);
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const pillar = await find(props);
  if (!pillar) return {};
  return { title: { absolute: `${pillar.name} | FTSI` }, description: PILLAR_CONTENT[pillar.number]!.summary };
}

export default async function Page(props: Props) {
  const pillar = await find(props);
  if (!pillar) notFound();
  return <PillarPage pillar={pillar} />;
}
