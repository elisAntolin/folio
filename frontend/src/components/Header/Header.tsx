import { getSessionEmail, reportApiError, signOut } from "../../api";
import { useState } from "react";
import "./Header.css";
import logo from "/folio.svg";
import { Link, useNavigate } from "react-router";

import NotificationPageModal from "../modals/NotificationPageModal/NotificationPageModal";
import UserMenu from "../modals/UserMenu/UserMenu";
import SettingsModal from "../modals/SettingsModal/SettingsModal";

function Header({ onAccessDecision }: { onAccessDecision?: (pageId: string) => void }) {
  const navigate = useNavigate();
  const name = getSessionEmail();
  const photoUrl = undefined;
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  return (
    <header>
      <Link to="/" className="header-logo-link" aria-label="Ir para a página inicial">
        <img className="header-logo" src={logo} alt="Folio" />
        <span className="header-wordmark" aria-hidden="true">folio<span>.</span></span>
      </Link>

      <div className="header-actions">
        <NotificationPageModal onAccessDecision={onAccessDecision} />
        <span className="header-divider">|</span>

        <span className="header-user">{name}</span>

        <UserMenu
          name={name}
          photoUrl={photoUrl}
          onSettingsClick={() => setIsSettingsOpen(true)}
          onLogout={() => void signOut().then(() => navigate("/login")).catch(reportApiError)}
        />
      </div>
      <SettingsModal open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
    </header>
  );
}

export default Header;
