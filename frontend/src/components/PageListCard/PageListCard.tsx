import "./PageListCard.css";
import PageCard from "../PageCard/PageCard";

export interface HomePageItem {
  id: string;
  title: string;
  category: string;
  coverImageUrl: string | null;
  editedLabel?: string;
  recent?: boolean;
  readOnly?: boolean;
}

interface PageListCardProps {
  pages: HomePageItem[];
  onEdit: (id: string, newTitle: string, newCategory: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  favoriteIds: string[];
  onFavoriteChange: (id: string, isFavorite: boolean) => void;
}

function PageListCard({
  pages,
  onEdit,
  onDelete,
  favoriteIds,
  onFavoriteChange,
}: PageListCardProps) {
  return (
    <div className="page-list">
      {pages.map((page) => (
        <PageCard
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

export default PageListCard;
