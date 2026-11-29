import "./Sidebar.css";
import SearchFilterBar from "../SearchFilterBar/SearchFilterBar";
import SortFilter from "../modals/SortFilter/SortFilter";
import homeIcon from "../../assets/casa.svg";

export default function SharedSidebar({ title }: { title: string }) {
  return (
          <aside className="sidebar">
            <section className="sidebar-pages" aria-label="Página compartilhada">
              <div className="sidebar-pages-header"><h2>{title}</h2><SortFilter onSortChange={() => {}} /></div>
              <div className="sidebar-search"><SearchFilterBar showFilter={false} /></div>
              <hr className="sidebar-divider" />
              <nav className="sidebar-navigation" aria-label="Página compartilhada">
                <ul className="sidebar-list"><li><span className="sidebar-link sidebar-link-home" aria-current="page"><img src={homeIcon} alt="" /><span className="page-name">{title}</span></span></li></ul>
              </nav>
            </section>
          </aside>
  );
}
