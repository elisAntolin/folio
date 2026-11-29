import { api, reportApiError, type Permission } from "../../../api";
import { useEffect, useState } from "react";
import { Popover } from "radix-ui";
import "./NotificationPageModal.css";
import bellIcon from "../../../assets/sino.svg";
import Avatar from "../../Avatar/Avatar";
import PermissionAnalysisModal from "../PermissionAnalysisModal/PermissionAnalysisModal";

type Decision = "GRANTED" | "DENIED";
type NotificationItem = {
  id: string;
  kind: "PAGE_SHARED" | "ACCESS_REQUESTED" | "ACCESS_GRANTED" | "ACCESS_DENIED";
  actorEmail: string;
  pageId: string;
  pageTitle: string;
  permission: Permission;
  message: string | null;
  decision: Decision | null;
  createdAt: string;
  read: boolean;
};
type Inbox = { items: NotificationItem[]; unreadCount: number; nextCursor: string | null };

function actionOf(item: NotificationItem) {
  switch (item.kind) {
    case "PAGE_SHARED": return "compartilhou uma página";
    case "ACCESS_REQUESTED":
      return item.permission === "EDITOR" ? "solicitou permissão de edição" : "solicitou acesso à página";
    case "ACCESS_GRANTED": return "concedeu acesso à página";
    case "ACCESS_DENIED": return "negou acesso à página";
  }
}

async function loadNotifications() {
  const inbox = await api<Inbox>("/notifications");
  const items = [...inbox.items];
  let cursor = inbox.nextCursor;
  while (cursor) {
    const batch = await api<Inbox>(`/notifications?before=${encodeURIComponent(cursor)}`);
    items.push(...batch.items);
    cursor = batch.nextCursor;
  }
  return { items, unreadCount: inbox.unreadCount };
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

function NotificationPageModal({ onAccessDecision }: { onAccessDecision?: (pageId: string) => void }) {
  const [{ items: notifications, unreadCount }, setInbox] = useState<{ items: NotificationItem[]; unreadCount: number }>({
    items: [],
    unreadCount: 0,
  });
  const [checked, setChecked] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(null);

  useEffect(() => {
    let active = true;
    void loadNotifications().then((inbox) => {
      if (active) setInbox(inbox);
    }).catch(reportApiError).finally(() => {
      if (active) setChecked(true);
    });
    return () => { active = false; };
  }, [revision]);

  function handleReview(notification: NotificationItem) {
    setSelectedNotification(notification);
    if (!notification.read) {
      void api(`/notifications/${notification.id}/read`, "PUT")
        .then(() => setRevision((value) => value + 1)).catch(reportApiError);
    }
  }

  async function handleDecision(decision: "granted" | "denied") {
    if (!selectedNotification) return;
    await api(`/notifications/${selectedNotification.id}/decision`, "PUT", {
      decision: decision === "granted" ? "GRANTED" : "DENIED",
    });
    setRevision((value) => value + 1);
    onAccessDecision?.(selectedNotification.pageId);
  }

  return (
    <>
      <Popover.Root onOpenChange={(open) => { if (open && checked) setRevision((value) => value + 1); }}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className="notification-trigger"
            aria-label="Abrir notificações"
          >
            <img src={bellIcon} alt="" />

            {unreadCount > 0 && (
              <span className="notification-badge">{unreadCount}</span>
            )}
          </button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            className="notification-panel"
            align="end"
            sideOffset={8}
            collisionPadding={12}
          >
            <div className="notification-header">
              <Popover.Close asChild>
                <button
                  type="button"
                  className="notification-close"
                  aria-label="Cancelar"
                >
                  ×
                </button>
              </Popover.Close>

              <h2>Notificações</h2>
            </div>

            <div className="notification-list">
              {notifications.length > 0 ? (
                notifications.map((notification) => (
                  <div className="notification-item" key={notification.id}>
                    <Avatar
                      name={notification.actorEmail}
                    />

                    <div className="notification-content">
                      <p>
                        <strong>{notification.actorEmail}</strong>{" "}
                        {actionOf(notification)}
                      </p>
                      <p className="notification-message">
                        <strong>Mensagem: </strong>
                        {notification.message ?? notification.pageTitle}
                      </p>
                      <div className="notification-meta">
                        <span>{dateFormat.format(new Date(notification.createdAt))}</span>
                        <button
                          type="button"
                          className="notification-review"
                          aria-label={`Analisar solicitação de ${notification.actorEmail}`}
                          onClick={() => handleReview(notification)}
                        >
                          Analisar
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="notification-empty">
                  Nenhuma notificação no momento.
                </div>
              )}
            </div>

            <Popover.Arrow className="notification-arrow" />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {selectedNotification && (
        <PermissionAnalysisModal
          open={Boolean(selectedNotification)}
          onOpenChange={(open) => {
            if (!open) setSelectedNotification(null);
          }}
          userName={selectedNotification.actorEmail}
          action={actionOf(selectedNotification)}
          message={selectedNotification.message ?? selectedNotification.pageTitle}
          decision={selectedNotification.decision}
          onDecision={selectedNotification.kind === 'ACCESS_REQUESTED' ? handleDecision : undefined}
        />
      )}
    </>
  );
}

export default NotificationPageModal;
