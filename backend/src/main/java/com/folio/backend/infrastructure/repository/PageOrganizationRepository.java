package com.folio.backend.infrastructure.repository;

import com.folio.backend.application.service.PageQueries.Scope;
import com.folio.backend.application.sharing.PageAccessLevel;
import com.folio.backend.application.sharing.PageSummary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class PageOrganizationRepository {
    private static final RowMapper<PageSummary> SUMMARY = (rs, row) -> new PageSummary(
            rs.getObject("id", UUID.class), rs.getObject("category_id", UUID.class), rs.getObject("parent_page_id", UUID.class),
            rs.getObject("root_id", UUID.class), rs.getString("root_title"), rs.getString("title"), rs.getString("cover_image_url"),
            PageAccessLevel.valueOf(rs.getString("permission")), rs.getBoolean("favorite"),
            rs.getObject("last_edited_at", OffsetDateTime.class), rs.getBoolean("recent"),
            rs.getObject("root_created_at", OffsetDateTime.class));

    private static final String CHILD_LAST_EDIT = """
            (SELECT MAX(child.last_edited_at)
             FROM pages child
             WHERE child.parent_page_id = p.id AND child.deleted_at IS NULL
               AND (child.owner_user_id = a.user_id OR EXISTS (
                   SELECT 1 FROM page_permissions permission
                   WHERE permission.page_id = child.id AND permission.user_id = a.user_id
               )))
            """;

    private static final String COLUMNS = """
            p.id, p.parent_page_id,
            CASE WHEN p.owner_user_id = a.user_id THEN p.category_id END AS category_id,
            COALESCE(parent.id, p.id) AS root_id, COALESCE(parent.title, p.title) AS root_title,
            COALESCE(parent.created_at, p.created_at) AT TIME ZONE current_setting('TimeZone') AS root_created_at,
            p.title, p.cover_image_url,
            p.id = (SELECT newest.id FROM pages newest WHERE newest.owner_user_id = a.user_id
                AND newest.parent_page_id IS NULL AND newest.deleted_at IS NULL
                ORDER BY newest.created_at DESC, newest.id DESC LIMIT 1) AS recent,
            CASE WHEN p.owner_user_id = a.user_id THEN 'OWNER'
                 WHEN pp.role = 'editor' THEN 'EDITOR' ELSE 'VIEWER' END AS permission,
            f.user_id IS NOT NULL AS favorite,
            (CASE WHEN p.parent_page_id IS NULL AND p.owner_user_id = a.user_id
                  THEN GREATEST(p.last_edited_at, %s)
                  ELSE p.last_edited_at END)
                AT TIME ZONE current_setting('TimeZone') AS last_edited_at
            """.formatted(CHILD_LAST_EDIT);

    private static final String OWNED_COLUMNS = """
            p.id, p.parent_page_id, p.category_id,
            p.id AS root_id, p.title AS root_title, p.created_at AT TIME ZONE current_setting('TimeZone') AS root_created_at, p.title, p.cover_image_url,
            p.id = (SELECT newest.id FROM pages newest WHERE newest.owner_user_id = a.user_id
                AND newest.parent_page_id IS NULL AND newest.deleted_at IS NULL
                ORDER BY newest.created_at DESC, newest.id DESC LIMIT 1) AS recent,
            'OWNER' AS permission, f.user_id IS NOT NULL AS favorite,
            GREATEST(p.last_edited_at, %s)
                AT TIME ZONE current_setting('TimeZone') AS last_edited_at
            """.formatted(CHILD_LAST_EDIT);

    private static final String FAVORITE_JOIN = """
            LEFT JOIN page_favorites f ON f.page_id = p.id AND f.user_id = a.user_id
            """;

    private static final String JOINS = """
            LEFT JOIN page_permissions pp ON pp.page_id = p.id AND pp.user_id = a.user_id
            LEFT JOIN pages parent ON parent.id = p.parent_page_id
                AND parent.parent_page_id IS NULL AND parent.deleted_at IS NULL
            """ + FAVORITE_JOIN;

    private final JdbcTemplate jdbc;
    public PageOrganizationRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Optional<PageSummary> find(UUID page, UUID user) {
        return jdbc.query("""
                WITH args AS (SELECT CAST(? AS UUID) AS user_id)
                SELECT %s FROM pages p CROSS JOIN args a %s
                WHERE p.id = ? AND p.deleted_at IS NULL
                  AND (p.owner_user_id = a.user_id OR pp.user_id IS NOT NULL)
                """.formatted(COLUMNS, JOINS), SUMMARY, user, page).stream().findFirst();
    }

    public List<PageSummary> list(UUID user, Scope scope, UUID category, boolean uncategorized, int limit, long offset) {
        String scopeCondition = switch (scope) {
            case OWNED -> "p.owner_user_id = a.user_id AND p.parent_page_id IS NULL";
            case SHARED -> "p.owner_user_id <> a.user_id AND pp.user_id IS NOT NULL";
            case FAVORITES -> "f.user_id IS NOT NULL AND (p.owner_user_id = a.user_id OR pp.user_id IS NOT NULL)";
        };
        boolean owned = scope == Scope.OWNED;
        String categoryAccess = owned ? "" : "p.owner_user_id = a.user_id AND ";
        String order = scope == Scope.FAVORITES ? "f.created_at DESC" : "last_edited_at DESC";
        return jdbc.query("""
                WITH args AS (SELECT CAST(? AS UUID) AS user_id, CAST(? AS UUID) AS category_id)
                SELECT %s
                FROM pages p CROSS JOIN args a
                %s
                WHERE p.deleted_at IS NULL AND (%s)
                  AND (a.category_id IS NULL OR (%sp.category_id = a.category_id))
                  AND (NOT ? OR (%sp.category_id IS NULL))
                ORDER BY %s, p.id LIMIT ? OFFSET ?
                """.formatted(owned ? OWNED_COLUMNS : COLUMNS, owned ? FAVORITE_JOIN : JOINS,
                        scopeCondition, categoryAccess, categoryAccess, order),
                SUMMARY, user, category, uncategorized, limit, offset);
    }

    public List<PageSummary> children(UUID parent, UUID user) {
        return jdbc.query("""
                WITH args AS (SELECT CAST(? AS UUID) AS user_id)
                SELECT %s FROM pages p CROSS JOIN args a %s
                WHERE p.parent_page_id = ? AND p.deleted_at IS NULL
                  AND (p.owner_user_id = a.user_id OR pp.user_id IS NOT NULL)
                ORDER BY p.last_edited_at DESC, p.id
                """.formatted(COLUMNS, JOINS), SUMMARY, user, parent);
    }

    public List<PageSummary> search(String query, UUID user, UUID category, boolean uncategorized, boolean favorites) {
        return jdbc.query("""
                WITH args AS NOT MATERIALIZED (
                    SELECT term,
                           replace(replace(replace(term, '!', '!!'), '%%', '!%%'), '_', '!_') AS pattern,
                           query, websearch_to_tsquery('portuguese', term) AS unaccented_query,
                           user_id, category_id
                    FROM (
                        SELECT folio_search_text(input.term) AS term,
                               websearch_to_tsquery('portuguese', input.term) AS query,
                               input.user_id, input.category_id
                        FROM (VALUES (CAST(? AS TEXT), CAST(? AS UUID), CAST(? AS UUID)))
                             AS input(term, user_id, category_id)
                    ) search_args
                ), matches AS (
                    SELECT p.id AS page_id,
                           CASE
                               WHEN folio_search_text(p.title) = a.term THEN 6
                               WHEN folio_search_text(p.title) ILIKE a.pattern || '%%' ESCAPE '!' THEN 5
                               WHEN folio_search_text(p.title) ILIKE '%%' || a.pattern || '%%' ESCAPE '!' THEN 4
                               WHEN folio_search_text(p.title) %%> a.term THEN 3
                               ELSE 2
                           END AS priority,
                           CASE WHEN folio_search_text(p.title) %%> a.term
                                THEN word_similarity(a.term, folio_search_text(p.title))
                                ELSE GREATEST(ts_rank(p.search_vector, a.query),
                                              ts_rank(p.search_vector_unaccented, a.unaccented_query))
                           END AS relevance
                    FROM pages p CROSS JOIN args a
                    WHERE p.deleted_at IS NULL AND a.term <> ''
                      AND (folio_search_text(p.title) ILIKE '%%' || a.pattern || '%%' ESCAPE '!'
                           OR folio_search_text(p.title) %%> a.term
                           OR p.search_vector @@ a.query
                           OR p.search_vector_unaccented @@ a.unaccented_query)
                    UNION ALL
                    SELECT pc.page_id, 1,
                           GREATEST(ts_rank(pc.search_vector, a.query),
                                    ts_rank(pc.search_vector_unaccented, a.unaccented_query))
                    FROM page_contents pc CROSS JOIN args a
                    WHERE pc.search_vector @@ a.query OR pc.search_vector_unaccented @@ a.unaccented_query
                ), ranked AS (
                    SELECT DISTINCT ON (page_id) page_id, priority, relevance
                    FROM matches
                    ORDER BY page_id, priority DESC, relevance DESC
                )
                SELECT %s FROM ranked r JOIN pages p ON p.id = r.page_id CROSS JOIN args a
                %s
                WHERE p.deleted_at IS NULL AND (p.owner_user_id = a.user_id OR pp.user_id IS NOT NULL)
                  AND (a.category_id IS NULL OR (p.owner_user_id = a.user_id AND p.category_id = a.category_id))
                  AND (NOT ? OR (p.owner_user_id = a.user_id AND p.category_id IS NULL))
                  AND (NOT ? OR f.user_id IS NOT NULL)
                ORDER BY r.priority DESC, r.relevance DESC, p.last_edited_at DESC, p.id
                LIMIT 50
                """.formatted(COLUMNS, JOINS), SUMMARY, query, user, category, uncategorized, favorites);
    }

    public void addFavorite(UUID page, UUID user) {
        jdbc.update("""
                INSERT INTO page_favorites (page_id, user_id) VALUES (?, ?)
                ON CONFLICT (user_id, page_id) DO NOTHING
                """, page, user);
    }

    public void removeFavorite(UUID page, UUID user) {
        jdbc.update("DELETE FROM page_favorites WHERE page_id = ? AND user_id = ?", page, user);
    }
}
