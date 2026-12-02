import { PortalNav } from "@/components/portal/PortalNav";
import { stageOf } from "@/lib/stages";
import { requireViewer } from "@/server/auth/viewer";
import { getMember } from "@/server/members";

export default async function MembersLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  const member = await getMember(viewer.memberId);
  return (
    <div className="wrap portal">
      <aside className="portal-side">
        <div className="portal-who">
          <p className="label">Signed in</p>
          <p className="portal-name">{member.display_name || member.email || "Member"}</p>
          <p className="tag">{stageOf(member.stage).label}</p>
        </div>
        <PortalNav steward={viewer.steward} admin={viewer.admin} />
        <form method="post" action="/api/auth/signout">
          <button type="submit" className="linkish">
            Sign out
          </button>
        </form>
      </aside>
      <div className="portal-main">{children}</div>
    </div>
  );
}
