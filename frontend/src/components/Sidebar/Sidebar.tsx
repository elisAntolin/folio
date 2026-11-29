import { api, inviteMember, reportApiError, type PageSummary } from "../../api";
import { getCategoryName } from "../../categories";
import { useEffect, useState } from "react";
import "./Sidebar.css";

import homeIcon from "../../assets/casa.svg";
import pageIcon from "../../assets/pagina.svg";
import plusIcon from "../../assets/mais.svg";
import filledPinIcon from "../../assets/fixar-diagonal-direita-preenchido.svg";

import SearchFilterBar from "../../components/SearchFilterBar/SearchFilterBar";
import PageActionsMenu from "../modals/PageActionsMenu/PageActionsMenu";
import SortFilter, {
  type SortOption,
} from "../modals/SortFilter/SortFilter";

import { Link, useNavigate } from "react-router";

const pinnedSubpagesStorageKey = "folio-pinned-subpages";

function getStoredPinnedSubpages(): string[] {
  const stored = localStorage.getItem(pinnedSubpagesStorageKey);

  if (!stored) return [];

  try {
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) &&
      parsed.every((id): id is string => typeof id === "string")
      ? parsed
      : [];
  } catch {
    return [];
  }
}

function Sidebar({ page, onEdit, onInvite }: {
  page?: PageSummary;
  onEdit: (page: PageSummary) => void;
  onInvite: (pageId: string) => void;
}) {
  const navigate = useNavigate();
  const [subpages, setSubpages] = useState<PageSummary[]>([]);
  const [query, setQuery] = useState("");
  const [pinnedSubpageIds, setPinnedSubpageIds] = useState(
    getStoredPinnedSubpages,
  );
  const [sortBy, setSortBy] = useState<SortOption>("alphabetical");

  const parentId = page?.parentId ?? page?.id;
  const [parent, setParent] = useState<PageSummary>();
  const parentTitle = parent && parent.id === parentId ? parent.title : page && page.id === parentId ? page.title : "";

  useEffect(() => {
    if (!parentId) return;
    let active = true;
    setSubpages([]);
    void Promise.all([
      api<PageSummary>(`/pages/${parentId}`),
      api<PageSummary[]>(`/pages/${parentId}/children`),
    ]).then(([loadedParent, children]) => {
      if (active) {
        setParent(loadedParent);
        setSubpages(children);
      }
    }).catch(reportApiError);
    return () => { active = false; };
  }, [parentId]);

  const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
  const sortedSubpages = subpages.filter((subpage) =>
    subpage.parentId === parentId &&
    subpage.title.toLocaleLowerCase("pt-BR").includes(normalizedQuery)
  );
  if (sortBy === "recent") sortedSubpages.reverse();
  sortedSubpages.sort((firstSubpage, secondSubpage) => {
    const firstIsPinned = pinnedSubpageIds.includes(firstSubpage.id);
    const secondIsPinned = pinnedSubpageIds.includes(secondSubpage.id);

    if (firstIsPinned !== secondIsPinned) {
      return firstIsPinned ? -1 : 1;
    }

    if (sortBy === "alphabetical") {
      return firstSubpage.title.localeCompare(secondSubpage.title, "pt-BR");
    }

    return 0;
  });

  async function handleCreateSubpage() {
    if (!parentId || parent?.permission !== "OWNER") return;
    try {
      const { id } = await api<{ id: string }>("/pages", "POST", { title: "Nova subpágina", parentId });
      const child = await api<PageSummary>(`/pages/${id}`);
      setSubpages((items) => [...items, child]);
      navigate(`/pages/${id}`, { state: { isNewPage: true } });
    } catch (error) {
      reportApiError(error);
    }
  }

  async function handleEditSubpage(id: string, title: string) {
    try {
      await api(`/pages/${id}/title`, "PATCH", { title });
      const updated = await api<PageSummary>(`/pages/${id}`);
      setSubpages((items) => items.map((item) => item.id === id ? { ...item, ...updated } : item));
      onEdit(updated);
      return true;
    } catch (error) {
      reportApiError(error);
      return false;
    }
  }

  async function handleDeleteSubpage(id: string) {
    try {
      await api(`/pages/${id}`, "DELETE");
      setSubpages((items) => items.filter((item) => item.id !== id));
      handlePinnedChange(id, false);
      if (id === page?.id && parentId) navigate(`/pages/${parentId}`);
      return true;
    } catch (error) {
      reportApiError(error);
      return false;
    }
  }

  function handlePinnedChange(id: string, isPinned: boolean) {
    const nextIds = isPinned
      ? [...new Set([...pinnedSubpageIds, id])]
      : pinnedSubpageIds.filter((subpageId) => subpageId !== id);
    setPinnedSubpageIds(nextIds);
    localStorage.setItem(pinnedSubpagesStorageKey, JSON.stringify(nextIds));
  }

  return (
    <aside className="sidebar">
      <section className="sidebar-pages" aria-labelledby="sidebar-title">
        <div className="sidebar-pages-header">
          <h2 id="sidebar-title">{parentTitle}</h2>
          <SortFilter onSortChange={setSortBy} />
        </div>

        <div className="sidebar-search">
          <SearchFilterBar showFilter={false} onSearchChange={setQuery} />
        </div>

        <hr className="sidebar-divider" />

        <nav className="sidebar-navigation" aria-label="Subpáginas">
          <ul className="sidebar-list">
            <li key={parentId}>
              <Link
                to={parentId ? `/pages/${parentId}` : '#'}
                className="sidebar-link sidebar-link-home"
              >
                <img src={homeIcon} alt="" />
                <span className="page-name">{parentTitle}</span>
              </Link>
              <ul>
                {sortedSubpages.map((subpage) => (
                  <li
                    key={subpage.id}
                    className={`sidebar-list-item${
                      pinnedSubpageIds.includes(subpage.id)
                        ? " sidebar-list-item-pinned"
                        : ""
                    }`}
                  >
                    <Link to={`/pages/${subpage.id}`} className="sidebar-link">
                      <img src={pageIcon} alt="" />
                      <span className="subpages-name">{subpage.title}</span>
                    </Link>
                    {pinnedSubpageIds.includes(subpage.id) && (
                      <img
                        className="sidebar-pinned-icon"
                        src={filledPinIcon}
                        alt="Subpágina fixada"
                      />
                    )}
                    <PageActionsMenu
                      currentTitle={subpage.title}
                      pageId={subpage.id}
                      onEdit={(newTitle) =>
                        handleEditSubpage(
                          subpage.id,
                          newTitle,
                        )
                      }
                      currentCategory={getCategoryName(subpage.categoryId)}
                      onDelete={() => handleDeleteSubpage(subpage.id)}
                      isSubpage
                      isPinned={pinnedSubpageIds.includes(subpage.id)}
                      onPinnedChange={(isPinned) =>
                        handlePinnedChange(subpage.id, isPinned)
                      }
                      onShare={async (email, permission) => {
                        await inviteMember(subpage.id, email, permission);
                        onInvite(subpage.id);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </li>
          </ul>
        </nav>

        <div className="sidebar-create-button">
          <button
            type="button"
            className="new-page"
            onClick={handleCreateSubpage}
            disabled={parent?.permission !== "OWNER"}
          >
            <img src={plusIcon} alt="" />
            <span>Criar subpágina</span>
          </button>
        </div>
      </section>
    </aside>
  );
}

export default Sidebar;
