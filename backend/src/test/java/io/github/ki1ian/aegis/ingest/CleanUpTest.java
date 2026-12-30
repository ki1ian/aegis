package io.github.ki1ian.aegis.ingest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.agent.CleanUp;
import io.github.ki1ian.aegis.event.EventRequest;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

/** Weeks pass, and what is old disappears. Uses the real time to keep events, 30 days. */
@SpringBootTest
@Import(TestDatabase.class)
@Tag("database")
@Transactional
class CleanUpTest {

  @Autowired private EventService events;
  @Autowired private CleanUp cleanUp;
  @Autowired private JdbcClient jdbc;
  @MockitoBean private Clock clock;

  @Test
  void deletesEventsAfter30Days() {
    at("2026-11-01T10:00:00Z");
    send("test:1", "agent.started");
    at("2026-11-01T10:00:01Z");
    send("test:1", "task.started");

    at("2026-12-01T10:00:00Z");
    cleanUp.run();
    assertThat(eventTypes()).containsExactly("agent.started", "task.started");

    at("2026-12-01T10:00:01Z");
    cleanUp.run();
    assertThat(eventTypes()).containsExactly("task.started");
  }

  @Test
  void deletesAnAgentTogetherWithItsLastEvent() {
    at("2026-11-01T10:00:00Z");
    send("test:1", "agent.started");
    send("test:2", "agent.started");
    jdbc.sql("INSERT INTO agent_names VALUES ('test:1', 'Reviewer'), ('test:2', 'Tester')")
        .update();
    at("2026-11-02T10:00:00Z");
    send("test:1", "agent.stopped");
    send("test:2", "agent.stopped");
    at("2026-11-20T10:00:00Z");
    send("test:2", "agent.started");
    send("test:2", "agent.stopped");

    at("2026-12-02T10:00:00Z");
    cleanUp.run();
    assertThat(agentKeys()).containsExactly("test:1", "test:2");

    at("2026-12-10T10:00:00Z");
    cleanUp.run();
    assertThat(agentKeys()).containsExactly("test:2");
    assertThat(jdbc.sql("SELECT name FROM agent_names").query(String.class).list())
        .containsExactly("Tester");
  }

  @Test
  void keepsAnAgentThatIsNotOffline() {
    at("2026-11-01T10:00:00Z");
    send("test:1", "task.started");

    at("2026-12-10T10:00:00Z");
    cleanUp.run();

    assertThat(eventTypes()).isEmpty();
    assertThat(agentKeys()).containsExactly("test:1");
  }

  @Test
  void aDeletedAgentThatReportsAgainIsNew() {
    at("2026-11-01T10:00:00Z");
    send("test:1", "agent.started");
    send("test:1", "agent.stopped");
    at("2026-12-10T10:00:00Z");
    cleanUp.run();
    assertThat(agentKeys()).isEmpty();

    send("test:1", "agent.started");

    assertThat(agentKeys()).containsExactly("test:1");
  }

  private void at(String time) {
    when(clock.instant()).thenReturn(Instant.parse(time));
  }

  private void send(String key, String type) {
    events.receive(
        new EventRequest(
            1,
            UUID.randomUUID(),
            OffsetDateTime.parse("2026-11-01T10:00:00Z"),
            "test",
            new EventRequest.Agent(key, null, null, null, null),
            type,
            Map.of()));
  }

  private List<String> eventTypes() {
    return jdbc.sql("SELECT type FROM events ORDER BY id").query(String.class).list();
  }

  private List<String> agentKeys() {
    return jdbc.sql("SELECT agent_key FROM agents ORDER BY agent_key").query(String.class).list();
  }
}
