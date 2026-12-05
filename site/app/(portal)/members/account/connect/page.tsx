import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "@/components/CodeBlock";
import { Crumbs } from "@/components/Crumbs";
import { CopyButton } from "@/components/portal/CopyButton";
import { trails } from "@/lib/crumbs";
import { TOOLS, type ToolScope } from "@/lib/mcp-tools";
import { SCOPE_LABEL, scopesFor } from "@/lib/scopes";
import { requireViewer } from "@/server/auth/viewer";
import { env } from "@/server/env";

export const metadata: Metadata = { title: "Connect an assistant" };
export const dynamic = "force-dynamic";

const GROUPS: { scope: ToolScope; title: string; who: string }[] = [
  { scope: "public", title: "Read", who: "Anyone, with or without a token." },
  { scope: "mine", title: "Mine", who: "Any signed-in member, with the mine scope." },
  { scope: "propose", title: "Propose", who: "Any signed-in member, with the propose scope." },
  { scope: "steward", title: "Steward", who: "Stewards, with the steward scope." },
  { scope: "admin", title: "Admin", who: "The founder, with the admin scope." },
];

/** Version of mcp-remote the Claude Desktop lines pin. */
const MCP_REMOTE = "mcp-remote@0.16.6";

export default async function Connect() {
  const viewer = await requireViewer();
  const url = `${env().PUBLIC_ORIGIN}/api/mcp`;
  const member = `${url}/member`;
  const signIn = `claude mcp add --transport http asylon ${member}`;
  const mine = new Set<string>(["public", ...scopesFor(viewer)]);
  const code = `claude mcp add --transport http asylon ${url} --header "Authorization: Bearer <token>"`;
  const desktop = JSON.stringify(
    {
      mcpServers: {
        asylon: {
          command: "npx",
          // mcp-remote fills ${ASYLON_TOKEN} from env itself, so the token stays out of args.
          // biome-ignore lint/suspicious/noTemplateCurlyInString: a placeholder mcp-remote expands
          args: ["-y", MCP_REMOTE, url, "--header", "Authorization: Bearer ${ASYLON_TOKEN}"],
          env: { ASYLON_TOKEN: "<token>" },
        },
      },
    },
    null,
    2,
  );
  return (
    <>
      <header>
        <Crumbs trail={trails.connect} />
        <h1>Connect an assistant</h1>
        <p className="lede">
          Asylon runs an MCP server, so an assistant you use, such as Claude, can read the research
          and, once you sign in from it or give it a token, act for you. It sees only what you
          allow, and everything it changes is recorded under your name and the token&apos;s.
        </p>
      </header>

      <section className="panel stack" aria-labelledby="signin" data-connect="signin">
        <h2 id="signin">Sign in from the app</h2>
        <p style={{ margin: 0 }}>
          Give the app this address. It sends you here to sign in as you always do, shows you what
          it asks for, and acts for you only once you approve.
        </p>
        <CodeBlock>
          <code>{member}</code>
        </CodeBlock>
        <p style={{ margin: 0 }}>
          <CopyButton text={member} label="Copy the address" />
        </p>
        <ul className="stack" style={{ margin: 0 }}>
          <li>
            <strong>claude.ai or Claude Desktop:</strong> in Settings, Connectors, add a custom
            connector named Asylon with the address above, then connect it.
          </li>
          <li>
            <strong>Claude Code:</strong> run the line below, then <code>/mcp</code> in Claude Code
            and choose Asylon to sign in. No token to copy.
          </li>
        </ul>
        <CodeBlock>
          <code>{signIn}</code>
        </CodeBlock>
        <p style={{ margin: 0 }}>
          <CopyButton text={signIn} label="Copy the line" />
        </p>
        <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
          Approving gives the app an access token like one you make yourself: it is listed on your
          Account page, named for the app, and you can revoke it there at any time. Steward and
          admin powers are never ticked for you. When it ends, the app asks you to sign in again.
          Proven with the MCP SDK&apos;s own client; if an app cannot finish signing in, a token
          works everywhere.
        </p>
      </section>

      <section className="panel stack" aria-labelledby="steps">
        <h2 id="steps">Or give it a token</h2>
        <ol style={{ margin: 0 }}>
          <li>
            Make a token on your <Link href="/members/account#tokens">Account</Link> page. Name it
            for where it will live, give it only the scopes it needs, and copy it: it is shown once.
          </li>
          <li>
            Add the server to your assistant with one of the lines below, putting the token in.
          </li>
          <li>
            Ask it something, such as &quot;What does Asylon&apos;s model say about a point in the
            hills of Lavalleja?&quot; or, with the <code>mine</code> scope, &quot;What waits for me
            in Asylon?&quot; It can call <code>get_connection</code> to see who it is acting as.
          </li>
        </ol>
        <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
          Without a token, <code>{url}</code> still answers, with the read tools only. Revoke a
          token on your Account page and it is refused at once; signing out everywhere revokes them
          all.
        </p>
      </section>

      <section className="panel stack" aria-labelledby="code">
        <h2 id="code">Claude Code, with a token</h2>
        <p style={{ margin: 0 }}>In a terminal:</p>
        <CodeBlock>
          <code>{code}</code>
        </CodeBlock>
        <p style={{ margin: 0 }}>
          <CopyButton text={code} label="Copy the line" />
        </p>
      </section>

      <section className="panel stack" aria-labelledby="desktop">
        <h2 id="desktop">Claude Desktop, with a token</h2>
        <p style={{ margin: 0 }}>
          In Settings, Developer, Edit Config, add this to <code>claude_desktop_config.json</code>{" "}
          and restart. It runs the <code>mcp-remote</code> bridge with Node, which sends your token
          with every request.
        </p>
        <CodeBlock>
          <code>{desktop}</code>
        </CodeBlock>
        <p style={{ margin: 0 }}>
          <CopyButton text={desktop} label="Copy the config" />
        </p>
      </section>

      <section className="panel stack" aria-labelledby="tools">
        <h2 id="tools">Every tool, by scope</h2>
        <p className="muted" style={{ margin: 0 }}>
          The scopes you may give a token:{" "}
          {scopesFor(viewer)
            .map((s) => SCOPE_LABEL[s].toLowerCase())
            .join("; ")}
          .
        </p>
        {GROUPS.map((g) => (
          <div key={g.scope} className="stack" data-scope={g.scope}>
            <h3 style={{ margin: 0 }}>
              {g.title} {mine.has(g.scope) ? <span className="tag defend">Yours</span> : null}
            </h3>
            <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
              {g.who}
            </p>
            <dl style={{ margin: 0 }}>
              {TOOLS.filter((t) => t.scope === g.scope).map((t) => (
                <div key={t.name} style={{ marginBottom: "0.6rem" }}>
                  <dt>
                    <code>{t.name}</code> {t.title.toLowerCase()}
                  </dt>
                  <dd style={{ margin: "0.15rem 0 0", fontSize: "0.9rem" }}>{t.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </section>
    </>
  );
}
