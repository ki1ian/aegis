package io.github.ki1ian.aegis.event;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

/** Reads the event log, newest first. */
@Repository
public class EventHistory {

  private final JdbcClient jdbc;
  private final ObjectMapper json;

  EventHistory(JdbcClient jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  /**
   * @param agentKey only this agent's events, or null for everyone's
   * @param before only events older than the one with this id, or null to start at the newest
   */
  public List<StoredEvent> find(String agentKey, Long before, int limit) {
    return jdbc.sql(
            """
            SELECT * FROM events
            WHERE (:agentKey::text IS NULL OR agent_key = :agentKey)
              AND (:before::bigint IS NULL OR id < :before)
            ORDER BY id DESC
            LIMIT :limit
            """)
        .param("agentKey", agentKey)
        .param("before", before)
        .param("limit", limit)
        .query(this::toEvent)
        .list();
  }

  /** The events that are newer than the one with this id, but at most the newest few. */
  public List<StoredEvent> findAfter(long id, int limit) {
    return jdbc.sql("SELECT * FROM events WHERE id > ? ORDER BY id DESC LIMIT ?")
        .params(id, limit)
        .query(this::toEvent)
        .list();
  }

  /** The id of the newest event, or 0 if there is none. */
  public long newestId() {
    return jdbc.sql("SELECT coalesce(max(id), 0) FROM events").query(Long.class).single();
  }

  private StoredEvent toEvent(ResultSet row, int rowNumber) throws SQLException {
    return new StoredEvent(
        row.getLong("id"),
        row.getObject("event_id", UUID.class),
        row.getObject("occurred_at", OffsetDateTime.class).toInstant(),
        row.getObject("received_at", OffsetDateTime.class).toInstant(),
        row.getString("source"),
        row.getString("agent_key"),
        row.getString("type"),
        json.readValue(row.getString("payload"), new TypeReference<>() {}));
  }
}
