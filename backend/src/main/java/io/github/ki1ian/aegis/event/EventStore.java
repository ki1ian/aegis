package io.github.ki1ian.aegis.event;

import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

/** Writes events to the {@code events} table. */
@Repository
public class EventStore {

  private final JdbcClient jdbc;
  private final ObjectMapper json;

  EventStore(JdbcClient jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  /**
   * Saves the event unless its id is already there. The database decides, in one step, so two
   * copies arriving at the same moment cannot both be stored.
   *
   * @return true if a row was added
   */
  boolean save(EventRequest event, EventType type, Map<String, Object> payload) {
    int rowsAdded =
        jdbc.sql(
                """
                INSERT INTO events (event_id, schema_version, occurred_at, source, agent_key,
                                    agent_name, agent_role, squad, parent_key, type, payload)
                VALUES (:eventId, :schemaVersion, :occurredAt, :source, :agentKey,
                        :agentName, :agentRole, :squad, :parentKey, :type, :payload::jsonb)
                ON CONFLICT (event_id) DO NOTHING
                """)
            .param("eventId", event.eventId())
            .param("schemaVersion", event.schemaVersion())
            .param("occurredAt", event.occurredAt())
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
}
