import { pageCoverImage } from "../../api";
import { Link } from "react-router";

import "./PageCard.css";

import PageActionsMenu from "../modals/PageActionsMenu/PageActionsMenu";

import capa from "../../assets/capa.jpg";
import clockIcon from "../../assets/relogio.svg";
import studyIcon from "../../assets/categoria-estudo.svg";

interface PageCardProps {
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

function PageCard({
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
}: PageCardProps) {

  return (
    <div className="page-card">
      <div className="page-card-cover">
        <Link to={`/pages/${id}`} className="page-card-cover-link">
          <img src={pageCoverImage(coverImageUrl, capa)} alt="Capa da página" />
        </Link>
        {recent && <span className="page-card-badge page-card-recent">
          <img src={clockIcon} alt="Recente" />
          Recente
        </span>}
        <div className="page-card-actions">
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
      </div>

      <div className="page-card-body">
        <div className="page-card-title-bar">
          <h2>{title}</h2>
          <span className="page-card-badge page-card-category">
            <img src={studyIcon} alt="Categoria" />
            {category}
          </span>
        </div>

        {editedLabel && <p>{editedLabel}</p>}
      </div>
    </div>
  );
}

export default PageCard;
