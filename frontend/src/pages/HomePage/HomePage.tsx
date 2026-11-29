import { useEffect, useState } from "react";
import { api, listPages, reportApiError, type PageSummary } from "../../api";
import { getCategoryId, getCategoryName } from "../../categories";
import Header from "../../components/Header/Header";
import SearchFilterBar from "../../components/SearchFilterBar/SearchFilterBar";
import PagesToolbar from "../../components/PagesToolbar/PagesToolbar";
import PageListCard, {
  type HomePageItem,
} from "../../components/PageListCard/PageListCard";
import PageListItem from "../../components/PageListItem/PageListItem";

const relativeTime = new Intl.RelativeTimeFormat("pt-BR", { numeric: "always" });

function formatLastEdit(timestamp: string, now: number) {
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time)) return undefined;
  const minutes = Math.floor((now - time) / 60_000);
  if (minutes < 1) return "Editado agora";
  if (minutes < 60) return `Editado há ${minutes} min`;
  if (minutes < 1440) return `Editado ${relativeTime.format(-Math.floor(minutes / 60), "hour")}`;
  return `Editado ${relativeTime.format(-Math.floor(minutes / 1440), "day")}`;
}

function HomePage() {
  const [mode, setMode] = useState<"grid" | "list">("grid");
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

  const [sharedPages, setSharedPages] = useState<PageSummary[]>([]);

  useEffect(() => {
    let active = true;
    void listPages("/pages/shared-with-me").then((results) => {
      if (active) setSharedPages(results);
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
        if (active) setPages(results.filter((page) => page.permission === "OWNER" && page.parentId === null));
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
      lastEditedAt,
      category: getCategoryName(null),
      coverImageUrl: page.id === groupId ? page.coverImageUrl : null,
      favorite: false,
      readOnly: true,
    })).filter((page) => page.title.toLocaleLowerCase("pt-BR").includes(search)),
  ]
    .filter((page) =>
      (selectedCategories.length === 0 || selectedCategories.includes(page.category)) &&
      (!showFavorites || page.favorite),
    )
    .sort((a, b) => search ? 0 : Date.parse(b.lastEditedAt) - Date.parse(a.lastEditedAt))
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
          />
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
