import { useEffect, useState } from "react";
import { Link } from "react-router";
import { listPages, reportApiError, type PageSummary } from "../../api";
import SearchFilterBar from "../SearchFilterBar/SearchFilterBar";
import SortFilter, { type SortOption } from "../modals/SortFilter/SortFilter";
import homeIcon from "../../assets/casa.svg";
import pageIcon from "../../assets/pagina.svg";
import "./Sidebar.css";

export default function SharedSidebar({ title, page }: { title: string; page?: PageSummary }) {
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortOption>("alphabetical");
  const pageId = page?.id;

  useEffect(() => {
    if (!pageId) return;
    let active = true;
    void listPages("/pages/shared-with-me").then((items) => {
      if (active) setPages(items);
    }).catch(reportApiError);
    return () => { active = false; };
  }, [pageId]);

  const groupId = page?.rootId;
  const parent = pageId === groupId ? page : pages.find((item) => item.id === groupId);
  const groupTitle = parent?.title ?? page?.rootTitle ?? title;
  const children = pages.filter((item) => groupId && item.rootId === groupId && item.id !== groupId);
  if (page && page.id !== groupId && !children.some((item) => item.id === page.id)) {
    children.push(page);
  }
  const visible = children.filter((item) =>
    item.title.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR")),
  );
  if (sort === "alphabetical") visible.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));

  const heading = <><img src={homeIcon} alt="" /><span className="page-name">{groupTitle}</span></>;
  return (
    <aside className="sidebar">
      <section className="sidebar-pages" aria-label="Página compartilhada">
        <div className="sidebar-pages-header">
          <h2>{groupTitle}</h2>
          {children.length > 0 && <SortFilter onSortChange={setSort} />}
        </div>
        {children.length > 0 && <div className="sidebar-search">
          <SearchFilterBar showFilter={false} onSearchChange={setQuery} />
        </div>}
        <hr className="sidebar-divider" />
        <nav className="sidebar-navigation" aria-label="Páginas disponíveis">
          <ul className="sidebar-list">
            <li>
              {parent && parent.id !== pageId
                ? <Link className="sidebar-link" to={`/pages/${parent.id}`}>{heading}</Link>
                : <span className={`sidebar-link${parent || !page ? " sidebar-link-home" : ""}`} aria-current={parent || !page ? "page" : undefined}>{heading}</span>}
              {visible.length > 0 && <ul>{visible.map((item) => (
                <li className="sidebar-list-item" key={item.id}>
                  <Link className="sidebar-link" to={`/pages/${item.id}`} aria-current={item.id === pageId ? "page" : undefined}>
                    <img src={pageIcon} alt="" /><span className="subpages-name">{item.title}</span>
                  </Link>
                </li>
              ))}</ul>}
            </li>
          </ul>
        </nav>
      </section>
    </aside>
  );
}
