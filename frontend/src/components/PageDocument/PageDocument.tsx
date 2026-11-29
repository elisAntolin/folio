import { useState } from "react";
import { useParams } from "react-router";
import "./PageDocument.css";
import BlockEditor from "../BlockEditor/BlockEditor";
import type { BlockEditorProps } from "../BlockEditor/BlockEditor";

import capa from "../../assets/capa.jpg";
import editImageIcon from "../../assets/editar-imagem.svg";
import CoverGalleryModal from "../modals/CoverGalleryModal/CoverGalleryModal";

type PageDocumentProps = BlockEditorProps & {
  coverImageUrl: string | null;
  onCoverChange?: (image: string | null) => Promise<void>;
};

function PageDocument({ initialContent, onChange, editable, coverImageUrl, onCoverChange }: PageDocumentProps) {
  const { id } = useParams();
  const coverImage = coverImageUrl === "/folio-cover.jpg" ? capa : coverImageUrl;
  const [isCoverGalleryOpen, setIsCoverGalleryOpen] = useState(false);

  return (
    <>
      <div className="page-document">
        <div className="page-document-cover">
          {coverImage && coverImage.startsWith("#") ? (
            <div
              className="page-document-cover-color"
              style={{ backgroundColor: coverImage }}
              aria-label="Cor de fundo da capa"
            />
          ) : coverImage ? (
            <img src={coverImage} alt="Capa do documento da página" />
          ) : (
            <div className="page-document-cover-empty" />
          )}

          {editable && onCoverChange && <button
            className="page-document-edit-image"
            title="Alterar imagem da capa"
            onClick={() => { if (editable) setIsCoverGalleryOpen(true); }}
          >
            <img src={editImageIcon} alt="" />
          </button>}
        </div>

        <div className="page-document-body">
          <BlockEditor key={id} initialContent={initialContent} onChange={onChange} editable={editable} />
        </div>
      </div>

      {onCoverChange && <CoverGalleryModal
        open={isCoverGalleryOpen}
        coverImage={coverImage}
        onOpenChange={setIsCoverGalleryOpen}
        onCoverChange={(image) => onCoverChange(image === capa ? '/folio-cover.jpg' : image)}
        onCoverRemove={() => onCoverChange(null)}
      />}
    </>
  );
}

export default PageDocument;
