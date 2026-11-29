import "./PageListItem.css";
import PageItem from "../PageItem/PageItem";
import type { HomePageItem } from "../PageListCard/PageListCard";

interface PageListItemProps {
  pages: HomePageItem[];
  onEdit: (id: string, newTitle: string, newCategory: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  favoriteIds: string[];
  onFavoriteChange: (id: string, isFavorite: boolean) => void;
}

function PageListItem({
  pages,
  onEdit,
  onDelete,
  favoriteIds,
  onFavoriteChange,
}: PageListItemProps) {
  return (
    <div className="page-list-item">
      {pages.map((page) => (
        <PageItem
          key={page.id}
          id={page.id}
          readOnly={page.readOnly}
          title={page.title}
          category={page.category}
          coverImageUrl={page.coverImageUrl}
          editedLabel={page.editedLabel}
          recent={page.recent}
          onEdit={(newTitle, newCategory) =>
            onEdit(page.id, newTitle, newCategory)
          }
          onDelete={() => onDelete(page.id)}
          isFavorite={favoriteIds.includes(page.id)}
          onFavoriteChange={(isFavorite) =>
            onFavoriteChange(page.id, isFavorite)
          }
        />
      ))}
    </div>
  );
}

export default PageListItem;
