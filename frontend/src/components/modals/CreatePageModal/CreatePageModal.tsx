import { getCategories } from "../../../categories";
import { useState } from "react";
import { Dialog } from "radix-ui";
import "./CreatePageModal.css";
import closeIcon from "../../../assets/fechar.svg";
import pageIcon from "../../../assets/pagina.svg";
import CategorySelect from "../CategorySelect/CategorySelect";

interface CreatePageModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (title: string, category: string) => Promise<boolean>;
}

function CreatePageModal({
  open,
  onOpenChange,
  onCreate,
}: CreatePageModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [pending, setPending] = useState(false);
  const categories = getCategories();
  const defaultCategory = categories.includes("Desenvolvimento") ? "Desenvolvimento" : categories[0];
  const selectedCategory = category || defaultCategory || "";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const newTitle = title.trim();

    if (!newTitle || pending) return;
    setPending(true);
    const saved = await onCreate(newTitle, selectedCategory).finally(() => setPending(false));
    if (!saved) return;

    setTitle("");
    setCategory("");
    onOpenChange(false);
  }

  function handleOpenChange(value: boolean) {
    onOpenChange(value);

    if (!value) {
      setTitle("");
      setCategory("");
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="create-overlay" />

        <Dialog.Content className="create-modal">
          <div className="create-header">
            <div className="create-heading">
              <img src={pageIcon} alt="" aria-hidden="true" />
              <Dialog.Title className="create-title">
                Criar Nova Página
              </Dialog.Title>
            </div>

            <Dialog.Close className="create-close" aria-label="Cancelar">
              <img src={closeIcon} alt="" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <Dialog.Description className="create-description">
            Preencha as informações para criar uma nova página.
          </Dialog.Description>

          <form onSubmit={handleSubmit}>
            <div className="create-field">
              <label htmlFor="page-title" className="create-label">
                Título da Página
              </label>

              <input
                id="page-title"
                className="create-input"
                type="text"
                placeholder="Ex: Planejamento Q3"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={60}
                autoFocus
                required
              />
            </div>

            <div className="create-field">
              <label className="create-label">Categoria da Página</label>

              <CategorySelect
                value={selectedCategory}
                onChange={setCategory}
                triggerClassName="create-select"
                contentClassName="create-select-content"
                itemClassName="create-select-item"
              />
            </div>

            <div className="create-footer">
              <Dialog.Close asChild>
                <button type="button" className="create-cancel">
                  Cancelar
                </button>
              </Dialog.Close>

              <button
                type="submit"
                className="create-submit"
                disabled={!title.trim()}
              >
                Criar Página
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default CreatePageModal;
