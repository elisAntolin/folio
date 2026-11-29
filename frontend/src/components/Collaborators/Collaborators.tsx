import "./Collaborators.css";

import type { Member } from "../../api";
import Avatar from "../Avatar/Avatar";

function Collaborators({ members, initials = [] }: { members: Member[]; initials?: string[] }) {

  return (
    <div className="users-avatars">
      {members.map((member) => <Avatar key={member.userId} name={member.email} />)}
      {initials.map((initial, index) => <Avatar key={index} name={initial} />)}
    </div>
  );
}

export default Collaborators;
