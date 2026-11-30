import { sources } from "@/lib/sources";
import { threats } from "@/lib/threats";

/** The site's datasets as downloads, built from the repository's data at build time. */
const FILES: Record<string, () => unknown> = {
  "threats.json": () => threats().map(({ track: _track, ...t }) => t),
  "sources.json": () => [...sources().values()],
};

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ file }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const make = FILES[file];
  if (!make) return new Response("Not found", { status: 404 });
  return new Response(`${JSON.stringify(make(), null, 2)}\n`, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `inline; filename="${file}"`,
    },
  });
}
