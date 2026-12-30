package io.github.ki1ian.aegis.telemetry;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.agent.SilenceCheck;
import io.github.ki1ian.aegis.event.EventRequest;
import io.github.ki1ian.aegis.ingest.EventService;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** The numbers of the last 15 minutes, from the events to the answer. The time is 10:15. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@Tag("database")
class TelemetryApiTest {

  @Autowired private MockMvc mvc;
  @Autowired private EventService events;
  @Autowired private SilenceCheck silenceCheck;
  @Autowired private JdbcClient jdbc;
  @MockitoBean private Clock clock;

  @BeforeEach
  void startEmpty() {
    // Loads are remembered in memory, which is why each test uses its own agents.
    jdbc.sql("TRUNCATE events, agents, agent_names").update();
  }

  @Test
  void isAllZeroWithoutEvents() throws Exception {
    String numbers = numbers();

    assertThat(JsonPath.<Integer>read(numbers, "$.window_minutes")).isEqualTo(15);
    assertThat(JsonPath.<Integer>read(numbers, "$.fleet.events_per_minute")).isZero();
    assertThat(JsonPath.<List<Integer>>read(numbers, "$.fleet.events_by_minute"))
        .hasSize(15)
        .containsOnly(0);
    assertThat(JsonPath.<Object>read(numbers, "$.fleet.tool_time_ms")).isNull();
    assertThat(JsonPath.<Integer>read(numbers, "$.fleet.tool_errors")).isZero();
  }

  @Test
  void countsEventsByMinute() throws Exception {
    send("10:00:00", "count:1", "agent.started"); // Just too old
    send("10:00:01", "count:1", "agent.heartbeat");
    send("10:13:30", "count:1", "agent.heartbeat");
    send("10:14:00", "count:1", "agent.heartbeat"); // One minute ago is not the last minute
    send("10:14:01", "count:1", "agent.heartbeat");
    send("10:15:00", "count:2", "agent.started");

    String numbers = numbers();

    assertThat(JsonPath.<List<Integer>>read(numbers, "$.fleet.events_by_minute"))
        .containsExactly(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2);
    assertThat(JsonPath.<Integer>read(numbers, "$.fleet.events_per_minute")).isEqualTo(2);
    assertThat(ofAgent(numbers, "count:1")).containsEntry("events_per_minute", 1);
    assertThat(ofAgent(numbers, "count:2")).containsEntry("events_per_minute", 1);
  }

  @Test
  void tellsHowLongToolsTypicallyTakeAndHowManyFailed() throws Exception {
    send("10:01:00", "tool:1", "tool.finished", Map.of("duration_ms", 100, "outcome", "ok"));
    send("10:02:00", "tool:1", "tool.finished", Map.of("duration_ms", 300, "outcome", "error"));
    send("10:03:00", "tool:1", "tool.finished", Map.of("outcome", "error"));
    send("10:04:00", "tool:2", "tool.finished", Map.of("duration_ms", 90000));
    send("10:05:00", "tool:3", "task.started");

    String numbers = numbers();

    assertThat(JsonPath.<Integer>read(numbers, "$.fleet.tool_time_ms")).isEqualTo(300);
    assertThat(JsonPath.<Integer>read(numbers, "$.fleet.tool_errors")).isEqualTo(2);
    assertThat(ofAgent(numbers, "tool:1")).containsEntry("tool_time_ms", 200);
    assertThat(ofAgent(numbers, "tool:3")).containsEntry("tool_time_ms", null);
  }

  @Test
  void measuresAToolWhoseSenderDoesNotSayHowLongItTook() throws Exception {
    send("10:05:00", "tool:1", "tool.started", Map.of("tool", "Bash"));
    // Another agent that uses the same tool must not get in the way.
    send("10:05:01", "tool:2", "tool.started", Map.of("tool", "Bash"));
    send("10:05:03", "tool:1", "tool.finished", Map.of("tool", "Bash"));
    send("10:05:09", "tool:2", "tool.finished", Map.of("tool", "Bash", "duration_ms", 100));

    String numbers = numbers();

    assertThat(ofAgent(numbers, "tool:1")).containsEntry("tool_time_ms", 3000);
    assertThat(ofAgent(numbers, "tool:2")).containsEntry("tool_time_ms", 100);
  }

  @Test
  void tellsHowMuchOfTheTimeAnAgentWasActive() throws Exception {
    send("10:03:00", "load:1", "task.started");
    send("10:06:00", "load:1", "task.completed");
    send("09:59:00", "load:2", "tool.started"); // A long tool, and nothing since

    String numbers = numbers();

    assertThat(ofAgent(numbers, "load:1")).containsEntry("load_percent", 20);
    assertThat(ofAgent(numbers, "load:2"))
        .containsEntry("load_percent", 100)
        .containsEntry("events_per_minute", 0);
  }

  @Test
  void doesNotCountWhatTheServerNoticedItself() throws Exception {
    send("10:09:30", "lost:1", "task.started");
    at("10:14:30");
    silenceCheck.run();

    String numbers = numbers();

    assertThat(jdbc.sql("SELECT count(*) FROM events").query(Integer.class).single()).isEqualTo(2);
    assertThat(JsonPath.<Integer>read(numbers, "$.fleet.events_per_minute")).isZero();
  }

  private String numbers() throws Exception {
    at("10:15:00");
    return mvc.perform(get("/api/v1/telemetry"))
        .andExpect(status().isOk())
        .andReturn()
        .getResponse()
        .getContentAsString();
  }

  private static Map<String, Object> ofAgent(String numbers, String key) {
    List<Map<String, Object>> found = JsonPath.read(numbers, "$.agents[?(@.key == '" + key + "')]");
    assertThat(found).hasSize(1);
    return found.getFirst();
  }

  private void send(String time, String key, String type) {
    send(time, key, type, Map.of());
  }

  private void send(String time, String key, String type, Map<String, Object> payload) {
    at(time);
    events.receive(
        new EventRequest(
            1,
            UUID.randomUUID(),
            OffsetDateTime.parse("2030-01-01T10:00:00Z"),
            "test",
            new EventRequest.Agent(key, null, null, null, null),
            type,
            payload));
  }

  private void at(String time) {
    when(clock.instant()).thenReturn(Instant.parse("2030-01-01T" + time + "Z"));
  }
}
