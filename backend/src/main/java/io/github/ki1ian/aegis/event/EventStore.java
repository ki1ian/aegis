package io.github.ki1ian.aegis.event;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

/** Writes events to the {@code events} table. */
@Repository
public class EventStore {

  /** Any fixed number works, as long as nothing else in this database locks the same one. */
  private static final long INGESTION_LOCK = 1;

  private final JdbcClient jdbc;
  private final ObjectMapper json;

  EventStore(JdbcClient jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  /**
   * Lets one event through at a time, until the current transaction ends. Without this, two events
   * about one agent could both read its old state, and one change would be lost. It also makes the
   * order of the ids the order in which events took effect.
   */
  public void waitForTurn() {
    jdbc.sql("SELECT pg_advisory_xact_lock(?)").param(INGESTION_LOCK).query().singleRow();
  }

  /**
   * Saves the event unless its id is already there. The database decides, in one step, so two
   * copies arriving at the same moment cannot both be stored.
   *
   * @return true if a row was added
   */
  public boolean save(
      EventRequest event, EventType type, Map<String, Object> payload, Instant receivedAt) {
    int rowsAdded =
        jdbc.sql(
                """
                INSERT INTO events (event_id, schema_version, occurred_at, received_at, source, agent_key,
                                    agent_name, agent_role, squad, parent_key, type, payload)
                VALUES (:eventId, :schemaVersion, :occurredAt, :receivedAt, :source, :agentKey,
                        :agentName, :agentRole, :squad, :parentKey, :type, :payload::jsonb)
                ON CONFLICT (event_id) DO NOTHING
                """)
            .param("eventId", event.eventId())
            .param("schemaVersion", event.schemaVersion())
            .param("occurredAt", event.occurredAt())
            .param("receivedAt", receivedAt.atOffset(ZoneOffset.UTC))
            .param("source", event.source())
            .param("agentKey", event.agent().key())
            .param("agentName", event.agent().name())
            .param("agentRole", event.agent().role())
            .param("squad", event.agent().squad())
            .param("parentKey", event.agent().parentKey())
            .param("type", type.wireName())
            .param("payload", json.writeValueAsString(payload))
            .update();
    return rowsAdded == 1;
  }

  /**
   * @return how many events were deleted
   */
  public int deleteBefore(Instant receivedAt) {
    return jdbc.sql("DELETE FROM events WHERE received_at < ?")
        .param(receivedAt.atOffset(ZoneOffset.UTC))
        .update();
  }

  /** Deletes everything these agents ever reported. */
  public void deleteOf(List<String> agentKeys) {
    jdbc.sql("DELETE FROM events WHERE agent_key IN (:keys)").param("keys", agentKeys).update();
  }

  /**
   * Records something the server noticed itself, such as an agent going silent, so that it shows up
   * in the agent's history. Senders cannot use these types.
   */
  public void saveSystemEvent(
      String type, String agentKey, Map<String, Object> payload, Instant now) {
    jdbc.sql(
            """
            INSERT INTO events (event_id, schema_version, occurred_at, received_at, source,
                                agent_key, type, payload)
            VALUES (:eventId, 1, :now, :now, 'system', :agentKey, :type, :payload::jsonb)
            """)
        .param("eventId", UUID.randomUUID())
        .param("now", now.atOffset(ZoneOffset.UTC))
        .param("agentKey", agentKey)
        .param("type", type)
        .param("payload", json.writeValueAsString(payload))
        .update();
  }
}
