package com.folio.backend.application.service;

import com.folio.backend.application.document.PageContent;
import com.folio.backend.application.document.PageNotFound;
import com.folio.backend.application.sharing.PageAccessException;
import com.folio.backend.application.sharing.PageAccessLevel;
import com.folio.backend.application.sharing.PageShareLink;
import com.folio.backend.infrastructure.repository.PageShareLinkRepository;
import com.folio.backend.infrastructure.repository.PagePermissionRepository;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
public class PageShareLinkService {
    @Value("${spring.jwt.secret}")
    private String tokenSecret;
    private final PageShareLinkRepository links;
    private final PageAuthorizationService authorization;
    private final PageContentService content;
    private final PagePermissionRepository permissions;

    public PageShareLinkService(PageShareLinkRepository links, PageAuthorizationService authorization,
                                PageContentService content, PagePermissionRepository permissions) {
        this.links = links;
        this.authorization = authorization;
        this.content = content;
        this.permissions = permissions;
    }

    public List<PageShareLink> list(UUID page, UUID actor) {
        authorization.requireOwner(page, actor);
        return links.list(page);
    }

    @Transactional
    public PageShareLink.Created create(UUID page, UUID actor, PageAccessLevel permission, Instant expiresAt) {
        lockOwner(page, actor);
        String role = PageSharingService.role(permission);
        validateExpiration(expiresAt);
        UUID id = UUID.randomUUID();
        String token = tokenFor(id);
        links.revokeAll(page);
        return new PageShareLink.Created(links.create(id, page, actor, role, hash(token), expiresAt), token);
    }

    @Transactional
    public PageShareLink.Created ensure(UUID page, UUID actor) {
        lockOwner(page, actor);
        var active = links.list(page).stream()
                .filter(link -> link.revokedAt() == null
                        && (link.expiresAt() == null || link.expiresAt().isAfter(Instant.now())))
                .findFirst();
        return active.isPresent() ? recover(page, actor, active.get().id())
                : create(page, actor, PageAccessLevel.VIEWER, null);
    }

    public PageShareLink.Created recover(UUID page, UUID actor, UUID linkId) {
        authorization.requireOwner(page, actor);
        PageShareLink link = links.list(page).stream()
                .filter(item -> item.id().equals(linkId) && item.revokedAt() == null
                        && (item.expiresAt() == null || item.expiresAt().isAfter(Instant.now())))
                .findFirst().orElseThrow(PageNotFound::new);
        String token = tokenFor(link.id());
        if (links.find(hash(token)).filter(target -> target.link().id().equals(linkId)).isEmpty()) {
            throw new PageAccessException.Conflict("Este link antigo não pode ser recuperado. Crie um novo link para substituí-lo.");
        }
        return new PageShareLink.Created(link, token);
    }

    private String tokenFor(UUID id) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(Base64.getDecoder().decode(tokenSecret), "HmacSHA256"));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(
                    mac.doFinal(("folio-share-link:" + id).getBytes(StandardCharsets.US_ASCII)));
        } catch (java.security.GeneralSecurityException error) {
            throw new IllegalStateException(error);
        }
    }

    @Transactional
    public void change(UUID page, UUID actor, UUID link, PageAccessLevel permission, Instant expiresAt) {
        lockOwner(page, actor);
        validateExpiration(expiresAt);
        if (!links.change(page, link, PageSharingService.role(permission), expiresAt)) throw new PageNotFound();
    }

    @Transactional
    public void revoke(UUID page, UUID actor, UUID link) {
        lockOwner(page, actor);
        if (!links.revoke(page, link)) throw new PageNotFound();
    }

    public PageShareLink.Target resolve(String token) {
        if (token.length() != 43 || !token.matches("[A-Za-z0-9_-]+")) throw new PageNotFound();
        var target = links.find(hash(token)).orElseThrow(PageNotFound::new);
        var link = target.link();
        if (link.revokedAt() != null || (link.expiresAt() != null && !link.expiresAt().isAfter(Instant.now()))) {
            throw new PageAccessException.Gone();
        }
        return target;
    }

    @Transactional
    public UUID accept(String token, UUID actor) {
        UUID page = resolve(token).pageId();
        authorization.lockPage(page);
        var target = resolve(token);
        permissions.grantFromLink(page, actor, target.link().permission().storedRole());
        return page;
    }

    public java.util.List<String> collaboratorInitials(UUID page) {
        return permissions.list(page).stream().map(member -> member.email().substring(0, 1).toUpperCase(java.util.Locale.ROOT)).toList();
    }

    public PageContent snapshot(PageShareLink.Target target) {
        return content.snapshot(target.pageId());
    }

    @Transactional
    public PageContent.Revision save(String token, UUID actor, JsonNode snapshot, Long version) {
        if (actor == null) throw new PageAccessException.Forbidden();
        // Link mutations and direct autosaves serialize on this same page row.
        var target = resolve(token);
        authorization.requireEditor(target.link().permission());
        UUID page = target.pageId();
        authorization.lockPage(page);
        authorization.requireEditor(resolve(token).link().permission());
        return content.updateLocked(page, snapshot, version);
    }

    private void lockOwner(UUID page, UUID actor) {
        authorization.requireOwner(page, actor);
        authorization.lockPage(page);
    }

    private void validateExpiration(Instant expiration) {
        if (expiration != null && !expiration.isAfter(Instant.now())) {
            throw new PageAccessException.Invalid("A expiração deve estar no futuro.");
        }
    }

    private String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.US_ASCII)));
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }
}
