import { useEffect, useState } from "react";
import "./HomePage.css";
import { api, listPages, reportApiError, type PageSummary } from "../../api";
import { getCategoryId, getCategoryName } from "../../categories";
import Header from "../../components/Header/Header";
import Icon from "../../components/Icon/Icon";
import SearchFilterBar from "../../components/SearchFilterBar/SearchFilterBar";
import PagesToolbar from "../../components/PagesToolbar/PagesToolbar";
import type { SortOption } from "../../components/modals/SortFilter/SortFilter";
import PageListCard, {
  type HomePageItem,
} from "../../components/PageListCard/PageListCard";
import PageListItem from "../../components/PageListItem/PageListItem";

function formatLastEdit(timestamp: string, now: number) {
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time)) return undefined;
  const minutes = Math.floor((now - time) / 60_000);
  if (minutes < 1) return "Agora";
  if (minutes < 60) return `${minutes} min atrás`;
  if (minutes < 1440) {
    const hours = Math.floor(minutes / 60);
    return `${hours} ${hours === 1 ? "hora" : "horas"} atrás`;
  }
  const days = Math.floor(minutes / 1440);
  return `${days} ${days === 1 ? "dia" : "dias"} atrás`;
}

function HomePage() {
  const [mode, setMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState<SortOption>("alphabetical");
  const [showFavorites, setShowFavorites] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const [pages, setPages] = useState<PageSummary[]>([]);
  const [loadedQuery, setLoadedQuery] = useState<string>();
  const [sharedLoaded, setSharedLoaded] = useState(false);

  const [sharedPages, setSharedPages] = useState<PageSummary[]>([]);

  useEffect(() => {
    let active = true;
    void listPages("/pages/shared-with-me").then((results) => {
      if (active) { setSharedPages(results); setSharedLoaded(true); }
    }).catch(reportApiError);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const search = query.trim();
    const timer = window.setTimeout(() => {
      const request = search
        ? api<PageSummary[]>(`/pages/search?${new URLSearchParams({ q: search })}`)
        : listPages();
      void request.then((results) => {
        if (active) {
          setPages(results.filter((page) => page.permission === "OWNER" && page.parentId === null));
          setLoadedQuery(search);
        }
      }).catch(reportApiError);
    }, search ? 250 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, revision]);

  async function updatePages(request: Promise<unknown>) {
    try {
      await request;
      setRevision((current) => current + 1);
      return true;
    } catch (error) {
      reportApiError(error);
      return false;
    }
  }

  function handleCreatePage(title: string, category: string) {
    return updatePages(api("/pages", "POST", { title, categoryId: getCategoryId(category) }));
  }

  function handleEditPage(id: string, title: string, category: string) {
    return updatePages(api(`/pages/${id}`, "PATCH", { title, categoryId: getCategoryId(category) }));
  }

  function handleDeletePage(id: string) {
    return updatePages(api(`/pages/${id}`, "DELETE"));
  }

  function handleFavoriteChange(id: string, isFavorite: boolean) {
    return updatePages(api(`/pages/${id}/favorite`, isFavorite ? "PUT" : "DELETE"));
  }

  const sharedGroups = new Map<string, { page: PageSummary; lastEditedAt: string }>();
  const ownedIds = new Set(pages.map((page) => page.id));
  const search = query.trim().toLocaleLowerCase("pt-BR");
  for (const page of sharedPages) {
    const groupId = page.rootId;
    if (ownedIds.has(groupId)) continue;
    const existing = sharedGroups.get(groupId);
    const lastEditedAt = existing && Date.parse(existing.lastEditedAt) > Date.parse(page.lastEditedAt)
      ? existing.lastEditedAt : page.lastEditedAt;
    sharedGroups.set(groupId, {
      page: !existing || page.id === groupId ? page : existing.page,
      lastEditedAt,
    });
  }

  const favoriteIds = pages.filter((page) => page.favorite).map(({ id }) => id);
  const filteredPages: HomePageItem[] = [
    ...pages.map((page) => ({ ...page, category: getCategoryName(page.categoryId) })),
    ...Array.from(sharedGroups, ([groupId, { page, lastEditedAt }]) => ({
      id: page.id,
      title: page.rootTitle,
      rootCreatedAt: page.rootCreatedAt,
      lastEditedAt,
      category: getCategoryName(null),
      coverImageUrl: page.id === groupId ? page.coverImageUrl : null,
      favorite: false,
      recent: false,
      readOnly: true,
    })).filter((page) => page.title.toLocaleLowerCase("pt-BR").includes(search)),
  ]
    .filter((page) =>
      (selectedCategories.length === 0 || selectedCategories.includes(page.category)) &&
      (!showFavorites || page.favorite),
    )
    .sort((a, b) => {
      if (sortBy === "alphabetical") return a.title.localeCompare(b.title, "pt-BR");
      const field = sortBy === "creation" ? "rootCreatedAt" : "lastEditedAt";
      return Date.parse(b[field]) - Date.parse(a[field]) || a.title.localeCompare(b.title, "pt-BR");
    })
    .map((page) => ({ ...page, editedLabel: formatLastEdit(page.lastEditedAt, now) }));

  return (
    <div>
      <Header></Header>
      <main>
        <section className="search-section">
          <SearchFilterBar onFilterChange={setSelectedCategories} onSearchChange={setQuery} />
        </section>

        <section className="pages-section">
          <PagesToolbar
            mode={mode}
            changeMode={setMode}
            onCreate={handleCreatePage}
            showFavorites={showFavorites}
            onFavoritesChange={setShowFavorites}
            onSortChange={setSortBy}
          />
          {filteredPages.length === 0 && sharedLoaded && loadedQuery === query.trim() && (
            <div className="pages-empty" role="status">
              <span className="pages-empty-face" aria-hidden="true">
                {showFavorites && !query.trim() && selectedCategories.length === 0
                  ? <span className="pages-empty-star"><Icon name="star" /></span>
                  : <Icon name="folder" width={34} height={34} />}
              </span>
              <p>{query.trim()
                ? "Nenhuma página encontrada para essa busca."
                : selectedCategories.length
                  ? "Nenhuma página encontrada nessa categoria."
                  : showFavorites
                    ? "Você ainda não tem páginas favoritas."
                    : "Nenhuma página criada ainda."}</p>
            </div>
          )}
          {mode === "grid" ? (
            <PageListCard
              pages={filteredPages}
              onEdit={handleEditPage}
              onDelete={handleDeletePage}
              favoriteIds={favoriteIds}
              onFavoriteChange={handleFavoriteChange}
            />
          ) : (
            <PageListItem
              pages={filteredPages}
              onEdit={handleEditPage}
              onDelete={handleDeletePage}
              favoriteIds={favoriteIds}
              onFavoriteChange={handleFavoriteChange}
            />
          )}
        </section>
      </main>
    </div>
  );
}

export default HomePage;
