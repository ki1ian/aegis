package io.github.ki1ian.aegis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.OffsetDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** The rules the database itself enforces, checked against a real PostgreSQL. */
@SpringBootTest
@Import(TestDatabase.class)
@Tag("database")
@Transactional // Each test's changes are rolled back, so tests cannot affect each other.
class DatabaseSchemaTest {

  private static final OffsetDateTime LONG_AGO = OffsetDateTime.parse("2020-01-01T00:00:00Z");

  @Autowired private JdbcClient jdbc;

  @Test
  void storesAnEventAndStampsItsArrival() {
    UUID eventId = UUID.randomUUID();
    insertEvent(eventId, "{\"tool\": \"Bash\"}");

    var row =
        jdbc.sql("SELECT payload ->> 'tool' AS tool, received_at FROM events WHERE event_id = ?")
            .param(eventId)
            .query((rs, n) ->
                new StoredEvent(
                    rs.getString("tool"), rs.getObject("received_at", OffsetDateTime.class)))
            .single();

    assertThat(row.tool()).isEqualTo("Bash");
    // The arrival time is the server's own, not the old time the sender claimed.
    assertThat(row.receivedAt()).isAfter(LONG_AGO.plusYears(1));
  }

  @Test
  void refusesTheSameEventTwice() {
    UUID eventId = UUID.randomUUID();
    insertEvent(eventId, "{}");

    assertThatThrownBy(() -> insertEvent(eventId, "{}")).isInstanceOf(DuplicateKeyException.class);
  }

  @Test
  void refusesAPayloadThatIsNotAnObject() {
    assertThatThrownBy(() -> insertEvent(UUID.randomUUID(), "\"free text\""))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("events_payload_is_object");
  }

  @ParameterizedTest
  @ValueSource(strings = {"active", "idle", "waiting", "fault", "lost_signal", "offline"})
  void acceptsEachKnownState(String state) {
    insertAgent("test:1", null, state);

    assertThat(countAgents()).isEqualTo(1);
  }

  @Test
  void refusesAnUnknownState() {
    assertThatThrownBy(() -> insertAgent("test:1", null, "sleeping"))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("agents_state_is_known");
  }

  @Test
  void acceptsASubAgentBeforeItsParent() {
    insertAgent("test:1:child", "test:1", "active");

    assertThat(countAgents()).isEqualTo(1);
  }

  private void insertEvent(UUID eventId, String payload) {
    jdbc.sql(
            """
            INSERT INTO events (event_id, schema_version, occurred_at, source, agent_key, type, payload)
            VALUES (?, 1, ?, 'test', 'test:1', 'tool.started', ?::jsonb)
            """)
        .params(eventId, LONG_AGO, payload)
        .update();
  }

  private void insertAgent(String key, String parentKey, String state) {
    jdbc.sql(
            """
            INSERT INTO agents (agent_key, source, name, parent_key, state, state_since,
                                first_seen_at, last_event_at, last_event_type)
            VALUES (:key, 'test', 'KESTREL', :parent, :state, now(), now(), now(), 'agent.started')
            """)
        .param("key", key)
        .param("parent", parentKey)
        .param("state", state)
        .update();
  }

  private int countAgents() {
    return jdbc.sql("SELECT count(*) FROM agents").query(Integer.class).single();
  }

  private record StoredEvent(String tool, OffsetDateTime receivedAt) {}
}
