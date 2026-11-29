package com.folio.backend.application.service;

import com.folio.backend.application.sharing.PageAccessLevel;
import com.folio.backend.application.sharing.PageShareLink;
import com.folio.backend.infrastructure.repository.PagePermissionRepository;
import com.folio.backend.infrastructure.repository.PageShareLinkRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class PageShareLinkServiceTest {
    private final PageShareLinkRepository links = mock(PageShareLinkRepository.class);
    private final PageAuthorizationService authorization = mock(PageAuthorizationService.class);
    private final PageContentService content = mock(PageContentService.class);
    private final PagePermissionRepository permissions = mock(PagePermissionRepository.class);
    private final PageShareLinkService service = new PageShareLinkService(links, authorization, content, permissions);
    private final UUID page = UUID.randomUUID();
    private final UUID owner = UUID.randomUUID();

    @BeforeEach
    void configureSecret() {
        ReflectionTestUtils.setField(service, "tokenSecret",
                java.util.Base64.getEncoder().encodeToString(new byte[32]));
    }

    @Test
    void createsRecoverableLinkAndReusesIt() {
        when(links.list(page)).thenReturn(List.of());
        when(links.create(any(), eq(page), eq(owner), eq("reader"), anyString(), isNull()))
                .thenAnswer(invocation -> new PageShareLink(invocation.getArgument(0),
                        PageAccessLevel.VIEWER, null, null, Instant.now()));
        var created = service.ensure(page, owner);
        when(links.list(page)).thenReturn(List.of(created.link()));
        when(links.find(anyString())).thenReturn(Optional.of(
                new PageShareLink.Target(page, "Página", null, created.link())));

        var recovered = service.ensure(page, owner);

        assertEquals(created.token(), recovered.token());
        assertEquals(created.link().id(), recovered.link().id());
        verify(links, times(1)).create(any(), eq(page), eq(owner), anyString(), anyString(), isNull());
        verify(authorization, atLeastOnce()).requireOwner(page, owner);
    }

    @Test
    void rejectsLegacyTokenRecoveryWithoutRevokingIt() {
        var legacy = new PageShareLink(UUID.randomUUID(), PageAccessLevel.VIEWER, null, null, Instant.now());
        when(links.list(page)).thenReturn(List.of(legacy));
        when(links.find(anyString())).thenReturn(Optional.empty());

        assertThrows(com.folio.backend.application.sharing.PageAccessException.Conflict.class,
                () -> service.ensure(page, owner));
        verify(links, never()).revokeAll(any());
    }
}
