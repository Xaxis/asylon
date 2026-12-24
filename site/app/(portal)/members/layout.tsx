import { PortalNav } from "@/components/portal/PortalNav";
import { stageOf } from "@/lib/stages";
import { requireViewer } from "@/server/auth/viewer";
import { getMember } from "@/server/members";
import { open } from "@/server/messages";

export default async function MembersLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  const [member, messages] = await Promise.all([getMember(viewer.memberId), open()]);
  return (
    <div className="wrap portal">
      <aside className="portal-side">
        <div className="portal-who">
          <p className="label">Signed in</p>
          <p className="portal-name">{member.display_name || member.email || "Member"}</p>
          <div className="portal-who-row">
            <p className="tag">{stageOf(member.stage).label}</p>
            {/* Beside the name, where a member looks for it, not below a list that scrolls. */}
            <form method="post" action="/api/auth/signout">
              <button type="submit" className="linkish">
                Sign out
              </button>
            </form>
          </div>
        </div>
        <PortalNav steward={viewer.steward} admin={viewer.admin} messages={messages} />
      </aside>
      <div className="portal-main">{children}</div>
    </div>
  );
}
