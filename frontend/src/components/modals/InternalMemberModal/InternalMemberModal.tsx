import { api, reportApiError, type Member } from "../../../api";
import { useEffect, useState } from "react";
import { Dialog, Select } from "radix-ui";
import "../SharePageModal/SharePageModal.css";

import closeIcon from "../../../assets/fechar.svg";
import chevronDownIcon from "../../../assets/chevron-baixo.svg";
import membersIcon from "../../../assets/membros.svg";

interface InternalMemberModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pageTitle: string;
  pageId?: string;
  onInvite?: (email: string, permission: string) => Promise<void>;
}

function InternalMemberModal({
  open,
  onOpenChange,
  pageTitle,
  pageId,
  onInvite,
}: InternalMemberModalProps) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState("editor");

  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const endpoint = `/pages/${pageId}/permissions`;
  useEffect(() => {
    if (!open || !pageId) return;
    let active = true;
    void api<Member[]>(endpoint).then((items) => {
      if (active) setMembers(items.filter((member) => member.permission !== "OWNER"));
    }).catch((cause: Error) => { if (active) setError(cause.message); });
    return () => { active = false; };
  }, [open, pageId, endpoint, revision]);

  async function updateMember(member: Member, permission?: "VIEWER" | "EDITOR") {
    setSaving(true);
    setError("");
    try {
      await api(`${endpoint}/${member.userId}`, permission ? "PATCH" : "DELETE", permission ? { permission } : undefined);
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar o acesso.");
    } finally {
      setSaving(false);
    }
  }

  async function handleInvite() {
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return;
    if (!onInvite) return;
    try {
      await onInvite(normalizedEmail, permission);
      setEmail("");
      setRevision((value) => value + 1);
    } catch (error) {
      reportApiError(error);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    onOpenChange(nextOpen);
    if (!nextOpen) {
      setEmail("");
      setPermission("editor");
      setMembers([]);
      setError("");
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="share-overlay" />
        <Dialog.Content className="share-modal">
          <div className="share-header">
            <div className="share-heading">
              <div className="share-title-row">
                <img src={membersIcon} alt="" aria-hidden="true" />
                <Dialog.Title className="share-title">
                  Gerenciar Membro
                </Dialog.Title>
              </div>
              <Dialog.Description className="share-description">
                Convide pessoas para colaborar em "{pageTitle}".
              </Dialog.Description>
            </div>
            <Dialog.Close className="share-close" aria-label="Cancelar">
              <img src={closeIcon} alt="" aria-hidden="true" />
            </Dialog.Close>
          </div>

          {error && <p role="alert">{error}</p>}
          {members.length > 0 && <section aria-label="Membros com acesso">
            <ul>{members.map((member) => <li key={member.userId}>
              <span>{member.email}</span>{" "}
              <select aria-label={`Permissão de ${member.email}`} value={member.permission} disabled={saving}
                onChange={(event) => void updateMember(member, event.target.value === "EDITOR" ? "EDITOR" : "VIEWER")}>
                <option value="VIEWER">Leitor</option>
                <option value="EDITOR">Editor</option>
              </select>{" "}
              <button type="button" disabled={saving} onClick={() => void updateMember(member)}>Remover</button>
            </li>)}</ul>
          </section>}
          <div className="share-section">
            <label className="share-label" htmlFor="internal-member-email">
              Convidar pessoas por e-mail
            </label>
            <div className="share-invite-row">
              <input
                id="internal-member-email"
                type="email"
                className="share-input"
                placeholder="nome@empresa.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
          </div>

          <div className="share-permission">
            <label className="share-label">Nível de acesso</label>
            <Select.Root value={permission} onValueChange={setPermission}>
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
                    <Select.Item className="share-select-item" value="editor">
                      <Select.ItemText>Editor</Select.ItemText>
                    </Select.Item>
                    <Select.Item className="share-select-item" value="reader">
                      <Select.ItemText>Leitor</Select.ItemText>
                    </Select.Item>
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
            <span className="share-helper">
              {permission === "editor"
                ? "Poderá visualizar e editar esta página."
                : "Poderá apenas visualizar esta página."}
            </span>
          </div>

          <div className="share-footer">
            <Dialog.Close asChild>
              <button className="share-cancel-button" type="button">
                Cancelar
              </button>
            </Dialog.Close>
            <button
              type="button"
              className="share-primary-button"
              onClick={handleInvite}
              disabled={!email.trim()}
            >
              Convidar
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default InternalMemberModal;
