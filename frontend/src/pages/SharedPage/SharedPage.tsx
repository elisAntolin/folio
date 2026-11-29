import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, restoreSession, type PageContent, type PageSummary } from "../../api";
import "../EditorPage/EditorPage.css";
import "../../components/Header/Header.css";
import logo from "/folio.svg";
import Collaborators from "../../components/Collaborators/Collaborators";
import SharedSidebar from "../../components/Sidebar/SharedSidebar";
import PageDocument from "../../components/PageDocument/PageDocument";

type Preview = Pick<PageSummary, "title" | "coverImageUrl"> & { snapshot: PageContent; initials: string[] };

export default function SharedPage() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState<Preview | "login" | string>();

  useEffect(() => {
    let active = true;
    const referrer = document.createElement("meta");
    referrer.name = "referrer";
    referrer.content = "no-referrer";
    document.head.append(referrer);
    const endpoint = `/shared/${encodeURIComponent(token)}`;
    async function openLink() {
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error("Link inválido.");
      const session = await restoreSession();
      if (!active) return;
      if (session) {
        const { pageId } = await api<{ pageId: string }>(`${endpoint}/accept`, "POST");
        if (active) navigate(`/pages/${pageId}`, { replace: true });
        return;
      }

      const response = await fetch(`/api${endpoint}`, { referrerPolicy: "no-referrer" });
      if (response.status === 401) {
        if (active) navigate("/login", { replace: true, state: { sharedToken: token } });
        return;
      }
      if (!response.ok) throw new Error("Este link está inválido, expirado ou revogado.");
      const page = await response.json() as Pick<Preview, "title" | "coverImageUrl">;
      const content = await fetch(`/api${endpoint}/content`, { referrerPolicy: "no-referrer" });
      if (!content.ok) throw new Error("Não foi possível carregar o conteúdo compartilhado.");
      const snapshot = await content.json() as PageContent;
      const collaborators = await fetch(`/api${endpoint}/collaborators`, { referrerPolicy: "no-referrer" });
      if (!collaborators.ok) throw new Error("Não foi possível carregar os participantes.");
      const initials = await collaborators.json() as string[];
      if (active) setState({ ...page, snapshot, initials });
    }

    void openLink().catch((error: unknown) => {
      if (active) setState(error instanceof Error ? error.message : "Não foi possível abrir o link.");
    });
    return () => {
      active = false;
      referrer.remove();
    };
  }, [navigate, token]);

  const signIn = <Link to="/login" state={{ sharedToken: token }}>Entrar</Link>;
  return (
    <div className="editor-page">
      <header>
        <Link to="/" className="header-logo-link" aria-label="Ir para a página inicial">
          <img className="header-logo" src={logo} alt="Folio" />
          <span className="header-wordmark" aria-hidden="true">folio<span>.</span></span>
        </Link>
        <div className="header-actions">{signIn}</div>
      </header>
      <div className="editor-body">
        {state && typeof state !== "string" && (
          <SharedSidebar title={state.title} />
        )}
        <div className="editor-content">
          <main className="editor-main">
            {state === undefined ? <p role="status">Abrindo link…</p>
              : state === "login" ? <p>Entre na sua conta para acessar este link de edição.</p>
              : typeof state === "string" ? <p role="alert">{state}</p>
              : <>
                <div className="colaboration-bar"><Collaborators members={[]} initials={state.initials} /></div>
                <PageDocument initialContent={state.snapshot.content} editable={false} coverImageUrl={state.coverImageUrl} />
              </>}
          </main>
        </div>
      </div>
    </div>
  );
}
