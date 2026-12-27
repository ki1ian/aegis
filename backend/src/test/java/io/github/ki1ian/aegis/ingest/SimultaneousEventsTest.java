package io.github.ki1ian.aegis.ingest;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.event.EventRequest;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Many senders at the same moment. Not transactional, so each event really is saved. */
@SpringBootTest
@Import(TestDatabase.class)
@Tag("database")
class SimultaneousEventsTest {

  private static final int AGENTS = 100;
  private static final List<String> TYPES =
      List.of("task.started", "task.completed", "task.failed", "input.required");

  @Autowired private EventService events;
  @Autowired private JdbcClient jdbc;

  @AfterEach
  void emptyTheTables() {
    jdbc.sql("TRUNCATE events, agents").update();
  }

  /** Each agent gets four events at once. Whichever is stored last must decide its state. */
  @Test
  void theLastStoredEventDecides() throws Exception {
    List<Future<Boolean>> results = new ArrayList<>();
    try (var senders = Executors.newFixedThreadPool(TYPES.size())) {
      for (int agent = 0; agent < AGENTS; agent++) {
        String key = "test:" + agent;
        for (String type : TYPES) {
          results.add(senders.submit(() -> events.receive(event(key, type))));
        }
      }
    }
    for (Future<Boolean> result : results) {
      assertThat(result.get()).isTrue();
    }

    assertThat(count("SELECT count(*) FROM events")).isEqualTo(AGENTS * TYPES.size());
    assertThat(count("SELECT count(*) FROM agents")).isEqualTo(AGENTS);
    int disagreeing =
        count(
            """
            SELECT count(*) FROM agents a
            WHERE last_event_type <> (SELECT type FROM events e WHERE e.agent_key = a.agent_key
                                      ORDER BY id DESC LIMIT 1)
            """);
    assertThat(disagreeing).isZero();
  }

  private int count(String sql) {
    return jdbc.sql(sql).query(Integer.class).single();
  }

  private static EventRequest event(String agentKey, String type) {
    return new EventRequest(
        1,
        UUID.randomUUID(),
        OffsetDateTime.parse("2026-12-27T21:00:00Z"),
        "test",
        new EventRequest.Agent(agentKey, null, null, null, null),
        type,
        Map.of());
  }
}
