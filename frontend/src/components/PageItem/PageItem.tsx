import { pageCoverImage } from "../../api";
import { Link } from "react-router";

import "./PageItem.css";

import capa from "../../assets/capa.jpg";
import clockIcon from "../../assets/relogio.svg";
import studyIcon from "../../assets/categoria-estudo.svg";

import PageActionsMenu from "../modals/PageActionsMenu/PageActionsMenu";

interface PageItemProps {
  id: string;
  readOnly?: boolean;
  title: string;
  category: string;
  onEdit: (newTitle: string, newCategory: string) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
  coverImageUrl: string | null;
  editedLabel?: string;
  recent?: boolean;
  isFavorite: boolean;
  onFavoriteChange: (isFavorite: boolean) => void;
}

function PageItem({
  id,
  readOnly = false,
  title,
  category,
  onEdit,
  onDelete,
  coverImageUrl,
  editedLabel,
  recent,
  isFavorite,
  onFavoriteChange,
}: PageItemProps) {

  return (
    <div className="page-item">
      <div className="page-item-cover">
        <Link to={`/pages/${id}`} className="page-item-cover-link">
          <img src={pageCoverImage(coverImageUrl, capa)} alt="Capa da página" />
        </Link>
      </div>

      <div className="page-item-body">
        <div className="page-item-title-bar">
          <h2>{title}</h2>

          <span className="page-item-badge page-item-category">
            <img src={studyIcon} alt="" />
            {category}
          </span>

          {recent && <span className="page-item-badge page-item-recent">
            <img src={clockIcon} alt="" />
            Recente
          </span>}

          {!readOnly && <PageActionsMenu
            currentTitle={title}
            currentCategory={category}
            pageId={id}
            onEdit={onEdit}
            onDelete={onDelete}
            isFavorite={isFavorite}
            onFavoriteChange={onFavoriteChange}
          />}
        </div>

        <div className="page-item-details">
          {editedLabel && <p>{editedLabel}</p>}
        </div>
      </div>
    </div>
  );
}

export default PageItem;
