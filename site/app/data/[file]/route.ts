import { DOWNLOADS } from "@/lib/downloads";

/** The site's datasets as downloads, built from the repository's data at build time. */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return DOWNLOADS.map(({ file }) => ({ file }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const d = DOWNLOADS.find((x) => x.file === file);
  if (!d) return new Response("Not found", { status: 404 });
  return new Response(d.body(), {
    headers: {
      "content-type": d.type,
      "content-disposition": `inline; filename="${d.file}"`,
    },
  });
}
