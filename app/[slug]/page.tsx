import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Row } from "@/components/explanation";
import { PageHeader } from "@/components/page-header";
import { Player } from "@/components/player";
import { architectures, placeOf } from "@/content";

export const dynamicParams = false;

export function generateStaticParams() {
  return architectures.map(({ slug }) => ({ slug }));
}

const find = (slug: string) => architectures.find((a) => a.slug === slug);

export async function generateMetadata({
  params,
}: PageProps<"/[slug]">): Promise<Metadata> {
  const arch = find((await params).slug);
  return { title: arch?.name, description: arch?.summary };
}

export default async function ArchitecturePage({ params }: PageProps<"/[slug]">) {
  const arch = find((await params).slug);
  if (!arch) notFound();

  return (
    <>
      <PageHeader title={arch.name} place={placeOf(arch)} summary={arch.summary} />
      <Player key={arch.slug} arch={arch} />

      <section
        aria-label="Trade-offs"
        className="band grid gap-x-14 gap-y-10 border-t bg-card py-14 lg:grid-cols-2 lg:py-20"
      >
        <Passage title="Good for">{arch.goodFor}</Passage>
        <Passage title="Watch out">{arch.watchOut}</Passage>
        {arch.notes?.map((note) => (
          <Passage key={note.title} title={note.title}>
            {note.text}
          </Passage>
        ))}
      </section>

      {arch.sources && (
        <section className="band grow border-t py-14 lg:py-16">
          <h2 className="mb-5 text-2xl font-medium tracking-[-0.02em]">
            {arch.sources.length > 1 ? "References" : "Reference"}
          </h2>
          <div className="flex max-w-[52rem] flex-col gap-8">
            {arch.sources.map(({ label, authors, year, url }) => (
              <dl key={url} className="divide-y border-y text-[0.9375rem] leading-normal">
                <Row title="Paper">
                  <a
                    href={url}
                    className="underline decoration-input underline-offset-4 hover:text-primary hover:decoration-current"
                  >
                    {label}
                  </a>
                </Row>
                <Row title="Authors">{authors}</Row>
                <Row title="Posted">
                  {year}, {url.replace("https://arxiv.org/abs/", "arXiv:")}
                </Row>
              </dl>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Passage({ title, children }: { title: string; children: string }) {
  return (
    <div>
      <h2 className="text-2xl font-medium tracking-[-0.02em]">{title}</h2>
      <p className="mt-3 max-w-[34em]">{children}</p>
    </div>
  );
}
