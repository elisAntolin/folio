package com.folio.backend.application.sharing;

import java.time.OffsetDateTime;
import java.util.UUID;

public record PageSummary(UUID id, UUID categoryId, UUID parentId, UUID rootId, String rootTitle, String title, String coverImageUrl,
                          PageAccessLevel permission, boolean favorite, OffsetDateTime lastEditedAt, boolean recent, OffsetDateTime rootCreatedAt) {}
