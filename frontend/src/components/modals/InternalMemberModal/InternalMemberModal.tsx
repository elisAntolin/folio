import { api, type Member } from "../../../api";
import { useEffect, useState } from "react";
import { Dialog, Select } from "radix-ui";
import "../SharePageModal/SharePageModal.css";

import chevronDownIcon from "../../../assets/chevron-baixo.svg";
import closeIcon from "../../../assets/fechar.svg";

import membersIcon from "../../../assets/membros.svg";

function MemberSelect({ id, value, disabled, placeholder, options, onChange }: {
  id: string;
  value: string;
  disabled: boolean;
  placeholder?: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select.Root value={value} disabled={disabled} onValueChange={onChange}>
      <Select.Trigger id={id} className="share-select">
        <Select.Value placeholder={placeholder} />
        <Select.Icon><img src={chevronDownIcon} alt="" /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="share-select-content" position="popper" sideOffset={5}>
          <Select.Viewport>
            {options.map((option) => (
              <Select.Item key={option.value} value={option.value} className="share-select-item">
                <Select.ItemText>{option.label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

interface InternalMemberModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pageTitle: string;
  pageId: string;
  onMembersChanged?: () => void;
}

function InternalMemberModal({
  open,
  onOpenChange,
  pageTitle,
  pageId,
  onMembersChanged,
}: InternalMemberModalProps) {
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState("");
  const selectedMember = members.find((member) => member.userId === selectedId);
  const [pending, setPending] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const endpoint = `/pages/${pageId}/permissions`;
  useEffect(() => {
    if (!open || !pageId) return;
    let active = true;
    void api<Member[]>(endpoint).then((items) => {
      if (active) setMembers(items.filter((member) => member.permission !== "OWNER"));
    }).catch((cause: Error) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, pageId, endpoint]);

  async function saveChanges() {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      for (const [id, permission] of Object.entries(pending)) {
        await api(`${endpoint}/${id}`, permission === "REMOVE" ? "DELETE" : "PATCH",
          permission === "REMOVE" ? undefined : { permission });
        setPending((items) => {
          const next = { ...items };
          delete next[id];
          return next;
        });
      }
      const items = await api<Member[]>(endpoint);
      setMembers(items.filter((member) => member.permission !== "OWNER"));
      setSuccess("Alterações salvas.");
      onMembersChanged?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar o acesso.");
    } finally {
      setSaving(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (saving) return;
    if (!nextOpen) {
      setPending({});
      setSuccess("");
      setSelectedId("");
      setMembers([]);
      setError("");
      setLoading(true);
    }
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
                <img src={membersIcon} alt="" aria-hidden="true" />
                <Dialog.Title className="share-title">
                  Gerenciar membros
                </Dialog.Title>
              </div>
              <Dialog.Description className="share-description">
                Gerencie quem tem acesso a "{pageTitle}".
              </Dialog.Description>
            </div>
            <Dialog.Close className="share-close" aria-label="Cancelar">
              <img src={closeIcon} alt="" aria-hidden="true" />
            </Dialog.Close>
          </div>

          {error && <p role="alert">{error}</p>}
          {success && <p role="status">{success}</p>}
          <div className="share-section">
            <label className="share-label" htmlFor="member-select">Membro</label>
            <MemberSelect id="member-select" value={selectedId}
              disabled={saving || loading || members.length === 0}
              placeholder={loading ? "Carregando membros…" : members.length ? "Selecione um membro" : "Nenhum membro disponível"}
              options={members.map((member) => ({ value: member.userId, label: member.email }))}
              onChange={setSelectedId}
            />
          </div>

          {selectedMember && <div className="share-permission">
            <label className="share-label" htmlFor="member-permission">Nível de acesso</label>
            <MemberSelect id="member-permission" value={pending[selectedMember.userId] ?? selectedMember.permission}
              disabled={saving}
              options={[{ value: "VIEWER", label: "Leitor" }, { value: "EDITOR", label: "Editor" }, { value: "REMOVE", label: "Remover acesso" }]}
              onChange={(value) => {
                setSuccess("");
                setPending((items) => {
                  const next = { ...items };
                  if (value === selectedMember.permission) delete next[selectedMember.userId];
                  else next[selectedMember.userId] = value;
                  return next;
                });
              }}
            />
          </div>}

          <div className="share-footer">
            <Dialog.Close asChild>
              <button className="share-cancel-button" type="button" disabled={saving}>Fechar</button>
            </Dialog.Close>
            <button className="share-primary-button" type="button" disabled={saving || Object.keys(pending).length === 0}
              onClick={() => void saveChanges()}>Salvar</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default InternalMemberModal;
