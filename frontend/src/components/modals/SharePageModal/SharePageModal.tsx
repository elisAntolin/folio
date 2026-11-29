import { api } from "../../../api";
import { useEffect, useState } from "react";
import { Dialog, Select } from "radix-ui";
import "./SharePageModal.css";
import closeIcon from "../../../assets/fechar.svg";
import chevronDownIcon from "../../../assets/chevron-baixo.svg";
import linkIcon from "../../../assets/link.svg";

interface SharePageModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pageTitle: string;
  pageId: string;
}

function SharePageModal({
  open,
  onOpenChange,
  pageTitle,
  pageId,
}: SharePageModalProps) {
  const [linkPermission, setLinkPermission] = useState("reader");
  const [copied, setCopied] = useState(false);

  type ShareLink = { id: string; permission: "VIEWER" | "EDITOR"; expiresAt: string | null; revokedAt: string | null };
  const [activeLink, setActiveLink] = useState<ShareLink>();
  const [createdUrl, setCreatedUrl] = useState<{ id: string; value: string }>();
  const url = createdUrl && createdUrl.id === activeLink?.id ? createdUrl.value : "";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const endpoint = `/pages/${pageId}/share-links`;

  useEffect(() => {
    if (!open) return;
    let active = true;
    void api<ShareLink[]>(endpoint).then((links) => {
      if (!active) return;
      const link = links.find((item) => !item.revokedAt &&
        (!item.expiresAt || Date.parse(item.expiresAt) > Date.now()));
      setActiveLink(link);
      setLinkPermission(link?.permission === "EDITOR" ? "editor" : "reader");
      setLoaded(true);
    }).catch((cause: Error) => { if (active) setError(cause.message); });
    return () => { active = false; };
  }, [open, endpoint]);

  async function createLink() {
    setBusy(true);
    setError("");
    setCopied(false);
    const permission = linkPermission === "editor" ? "EDITOR" : "VIEWER";
    try {
      const { link, token } = await api<{ link: ShareLink; token: string }>(endpoint, "POST", { permission });
      setActiveLink(link);
      setCreatedUrl({ id: link.id, value: new URL(`/shared/${token}`, window.location.origin).href });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível gerar o link.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError("Não foi possível copiar. Selecione o link e copie manualmente.");
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (busy) return;
    setError("");
    setLoaded(false);
    setCopied(false);
    onOpenChange(nextOpen);
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="share-overlay" />
        <Dialog.Content className="share-modal">
          <div className="share-header">
            <div className="share-heading">
              <div className="share-title-row">
                <img src={linkIcon} alt="" aria-hidden="true" />
                <Dialog.Title className="share-title">
                  Compartilhar Página
                </Dialog.Title>
              </div>
              <Dialog.Description className="share-description">
                Compartilhe "{pageTitle}" por meio de um link público.
              </Dialog.Description>
            </div>
            <Dialog.Close className="share-close" aria-label="Cancelar">
              <img src={closeIcon} alt="" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div className="share-section">
            <label className="share-label" htmlFor="public-page-link">
              Link de acesso público
            </label>
            <div className="share-link-row">
              <input
                id="public-page-link"
                className="share-link"
                value={url}
                placeholder={activeLink ? "Link ativo. Gere outro para copiar uma nova URL." : "Nenhum link ativo"}
                readOnly
                aria-label="Link de acesso público"
              />
            </div>
          </div>

          <div className="share-permission">
            <label className="share-label">Permissão do link</label>
            <Select.Root
              value={linkPermission}
              onValueChange={setLinkPermission}
            >
              <Select.Trigger className="share-select">
                <Select.Value />
                <Select.Icon>
                  <img src={chevronDownIcon} alt="" aria-hidden="true" />
                </Select.Icon>
              </Select.Trigger>
              <Select.Portal>
                <Select.Content
                  className="share-select-content"
                  position="popper"
                  sideOffset={5}
                >
                  <Select.Viewport>
                    <Select.Item className="share-select-item" value="reader">
                      <Select.ItemText>Leitor</Select.ItemText>
                    </Select.Item>
                    <Select.Item className="share-select-item" value="editor">
                      <Select.ItemText>Editor</Select.ItemText>
                    </Select.Item>
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
            <span className="share-helper">
              {linkPermission === "reader"
                ? "Qualquer pessoa com o link poderá visualizar esta página."
                : "Pessoas com o link poderão editar após entrar na conta."}
            </span>
          </div>

          <span className="share-helper">A permissão selecionada será aplicada ao gerar o link.</span>
          {error && <p role="alert">{error}</p>}
          {activeLink && <p className="share-helper">
            Link ativo como {activeLink.permission === "EDITOR" ? "editor" : "leitor"}.
            Gerar outro desativa o anterior. Membros que já aceitaram mantêm o acesso.
          </p>}
          <div className="share-footer">
            <button className={url ? "share-cancel-button" : "share-primary-button"} type="button" disabled={busy || !loaded} onClick={() => void createLink()}>
              {activeLink ? "Gerar novo link" : "Gerar link"}
            </button>
            <Dialog.Close asChild>
              <button className="share-cancel-button" type="button">
                Cancelar
              </button>
            </Dialog.Close>
            <button
              type="button"
              className="share-primary-button"
              onClick={handleCopy}
              disabled={!url || busy || !loaded}
            >
              {copied ? "Copiado!" : "Copiar"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default SharePageModal;
