package io.github.ki1ian.aegis.event;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import tools.jackson.databind.annotation.JsonNaming;

/** Reads the event log, newest first. */
@Repository
class EventHistory {

  @JsonNaming(SnakeCaseStrategy.class)
  record StoredEvent(
      long id,
      UUID eventId,
      Instant occurredAt,
      Instant receivedAt,
      String source,
      String agentKey,
      String type,
      Map<String, Object> payload) {}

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
  List<StoredEvent> find(String agentKey, Long before, int limit) {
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
