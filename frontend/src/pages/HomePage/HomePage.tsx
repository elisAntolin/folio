import { Link } from "react-router";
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

function HomePage() {
  const [mode, setMode] = useState<"grid" | "list">("grid");
  const [showFavorites, setShowFavorites] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const [pages, setPages] = useState<PageSummary[]>([]);

  const [sharedPages, setSharedPages] = useState<PageSummary[]>([]);

  useEffect(() => {
    let active = true;
    async function loadSharedPages() {
      const results: PageSummary[] = [];
      const size = 100;
      for (let page = 0; active; page += 1) {
        const batch = await api<PageSummary[]>(`/pages/shared-with-me?page=${page}&size=${size}`);
        results.push(...batch);
        if (batch.length < size) {
          if (active) setSharedPages(results);
          return;
        }
      }
    }
    void loadSharedPages().catch(reportApiError);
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

  const favoriteIds = pages.filter((page) => page.favorite).map(({ id }) => id);
  const filteredPages: HomePageItem[] = pages
    .map((page) => ({ ...page, category: getCategoryName(page.categoryId) }))
    .filter((page) =>
      (selectedCategories.length === 0 || selectedCategories.includes(page.category)) &&
      (!showFavorites || page.favorite),
    );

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
        {sharedPages.length > 0 && <section className="pages-section">
          <h2>Compartilhadas comigo</h2>
          <ul>{sharedPages.map((page) => <li key={page.id}>
            <Link to={`/pages/${page.id}`}>{page.title}</Link>
          </li>)}</ul>
        </section>}
      </main>
    </div>
  );
}

export default HomePage;
