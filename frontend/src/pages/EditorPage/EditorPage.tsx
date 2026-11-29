import "./EditorPage.css";
import { useEffect, useState } from "react";
import { api, ApiError, reportApiError, type Member, type PageContent, type PageSummary } from "../../api";
import type { DocumentContent } from "../../components/BlockEditor/BlockEditor";
import { Link, useParams } from "react-router";

import Header from "../../components/Header/Header";
import Collaborators from "../../components/Collaborators/Collaborators";
import PageDocument from "../../components/PageDocument/PageDocument";
import Sidebar from "../../components/Sidebar/Sidebar";
import SharedSidebar from "../../components/Sidebar/SharedSidebar";
import ShareButton from "../../components/ShareButton/ShareButton";

function saveDocument(id: string, initialVersion: number) {
  let version = initialVersion;
  let pending: DocumentContent | undefined;
  let writing: Promise<void> | undefined;
  let timer: number | undefined;

  function flush() {
    window.clearTimeout(timer);
    if (writing) return writing;
    if (!pending) return Promise.resolve();
    writing = (async () => {
      while (pending) {
        const content = pending;
        pending = undefined;
        try {
          const revision = await api<{ version: number }>(`/pages/${id}/content`, "PUT", { content, version });
          version = revision.version;
        } catch (error) {
          pending ??= content;
          reportApiError(error);
          break;
        }
      }
    })().finally(() => { writing = undefined; });
    return writing;
  }

  return {
    change(content: DocumentContent) {
      pending = content;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void flush(), 450);
    },
    flush,
  };
}

const closingDocuments = new Map<string, Promise<void>>();

function EditorPage() {
  const { id = "" } = useParams();
  const [previousId, setPreviousId] = useState(id);
  const [document, setDocument] = useState<{
    id: string;
    page: PageSummary;
    snapshot: PageContent;
    save: ReturnType<typeof saveDocument>;
  }>();
  const [loadError, setLoadError] = useState<{ id: string; message: string }>();
  const [initials, setInitials] = useState<string[]>([]);
  const [memberRevision, setMemberRevision] = useState(0);
  const [memberList, setMemberList] = useState<{ id: string; members: Member[] }>();
  const current = document?.id === id ? document : undefined;
  const permission = current?.page.permission;

  if (previousId !== id) {
    setPreviousId(id);
    setDocument(undefined);
  }

  useEffect(() => {
    let active = true;
    let save: ReturnType<typeof saveDocument> | undefined;
    const path = `/pages/${id}`;
    const closing = closingDocuments.get(id) ?? Promise.resolve();
    void closing.then(() => active ? Promise.all([
      api<PageSummary>(path),
      api<PageContent>(`${path}/content`),
    ]) : undefined).then((result) => {
      if (!active || !result) return;
      const [page, snapshot] = result;
      save = saveDocument(id, snapshot.version);
      setDocument({ id, page, snapshot, save });
    }).catch((error: unknown) => { if (active) setLoadError({ id, message: error instanceof ApiError && error.status === 404 ? "Página não encontrada ou você não tem permissão para acessá-la." : error instanceof Error ? error.message : "Não foi possível carregar a página." }); });
    return () => {
      active = false;
      if (save) {
        const flushed = save.flush();
        closingDocuments.set(id, flushed);
        void flushed.finally(() => {
          if (closingDocuments.get(id) === flushed) closingDocuments.delete(id);
        });
      }
    };
  }, [id]);

  useEffect(() => {
    if (permission !== "OWNER") return;
    let active = true;
    void api<Member[]>(`/pages/${id}/permissions`).then((members) => {
      if (active) setMemberList({ id, members });
    }).catch(reportApiError);
    return () => { active = false; };
  }, [id, permission, memberRevision]);

  useEffect(() => {
    if (!permission || permission === "OWNER") return;
    let active = true;
    void api<string[]>(`/pages/${id}/permissions/collaborators`).then((items) => {
      if (active) setInitials(items);
    }).catch(reportApiError);
    return () => { active = false; };
  }, [id, permission]);

  function refreshMembers(pageId: string) {
    if (id === pageId) setMemberRevision((revision) => revision + 1);
  }

  function applyPageSummary(page: PageSummary) {
    setDocument((value) => value?.id === page.id ? { ...value, page } : value);
  }

  async function handleCoverChange(coverImageUrl: string | null) {
    await api(`/pages/${id}/cover`, "PATCH", { coverImageUrl });
    setDocument((value) => value?.id === id
      ? { ...value, page: { ...value.page, coverImageUrl } }
      : value);
  }

  return (
    <div className="editor-page">
      <Header />
      <div className="editor-body">
        {permission === "OWNER" ? <Sidebar page={current?.page} onEdit={applyPageSummary} onInvite={refreshMembers} />
          : current && <SharedSidebar title={current.page.title} page={current.page} />}
        <div className="editor-content">
          <main className="editor-main">
            {current && <div className="colaboration-bar">
              <Collaborators members={memberList?.id === id ? memberList.members : []} initials={permission === "OWNER" ? [] : initials} />
              {permission === "OWNER" && <ShareButton
                key={id}
                pageTitle={current?.page.title ?? ""}
                pageId={id}
                internal
                onMembersChanged={() => refreshMembers(id)}
              />}
            </div>}
            {loadError?.id === id && (
              <section className="editor-error" role="alert">
                <div className="editor-error-icon" aria-hidden="true">!</div>
                <h1>Não foi possível abrir a página</h1>
                <p>{loadError.message}</p>
                <Link className="editor-error-link" to="/">Voltar para suas páginas</Link>
              </section>
            )}
            {current && (
              <PageDocument
                key={id}
                initialContent={current.snapshot.content}
                onChange={current.save.change}
                editable={permission !== "VIEWER"}
                coverImageUrl={current.page.coverImageUrl}
                onCoverChange={handleCoverChange}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

export default EditorPage;
