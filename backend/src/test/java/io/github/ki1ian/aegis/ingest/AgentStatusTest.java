package io.github.ki1ian.aegis.ingest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.event.EventRequest;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

/** Events go in, and the agents table shows the right state. The clock is under test control. */
@SpringBootTest
@Import(TestDatabase.class)
@Tag("database")
@Transactional
class AgentStatusTest {

  @Autowired private EventService events;
  @Autowired private JdbcClient jdbc;
  @MockitoBean private Clock clock;

  @BeforeEach
  void startTheClock() {
    at("21:00:00");
  }

  @Test
  void followsASessionFromStartToFinish() {
    send("test:1", "agent.started");
    assertState("test:1", "idle", "21:00:00");

    at("21:00:30");
    send("test:1", "task.started");
    assertState("test:1", "active", "21:00:30");

    at("21:00:40");
    send("test:1", "tool.started", Map.of("tool", "Bash"));
    // Still active, so the state began earlier.
    assertState("test:1", "active", "21:00:30");

    at("21:00:41");
    send("test:1", "input.required", Map.of("kind", "approval", "tool", "Bash"));
    assertState("test:1", "waiting", "21:00:41");

    at("21:03:10");
    send("test:1", "tool.finished", Map.of("tool", "Bash", "outcome", "ok"));
    assertState("test:1", "active", "21:03:10");

    at("21:05:00");
    send("test:1", "task.completed");
    assertState("test:1", "idle", "21:05:00");
  }

  @Test
  void keepsWaitingWhenADifferentToolFinishes() {
    send("test:1", "input.required", Map.of("kind", "approval", "tool", "Bash"));

    send("test:1", "tool.finished", Map.of("tool", "Read", "outcome", "ok"));
    assertThat(column("test:1", "state")).isEqualTo("waiting");

    send("test:1", "tool.finished", Map.of("tool", "Bash", "outcome", "ok"));
    assertThat(column("test:1", "state")).isEqualTo("active");
    assertThat(column("test:1", "waiting_tool")).isNull();
  }

  @Test
  void aFinishedToolWithoutANameCountsAsTheAnswer() {
    send("test:1", "input.required", Map.of("kind", "approval", "tool", "Bash"));

    send("test:1", "tool.finished");

    assertThat(column("test:1", "state")).isEqualTo("active");
  }

  @Test
  void aSubAgentsEventKeepsItsParentAlive() {
    send("test:1", "tool.started", Map.of("tool", "Agent"));

    at("21:04:00");
    sendAs(new EventRequest.Agent("test:1:a", null, null, "Explore", "test:1"), "task.started");

    assertThat(time("test:1", "last_event_at")).isEqualTo(clock.instant());
    // The parent's own last event is still the running tool.
    assertThat(column("test:1", "last_event_type")).isEqualTo("tool.started");
    assertState("test:1", "active", "21:00:00");
  }

  @Test
  void aSubAgentBringsALostParentBack() {
    send("test:1", "task.started");
    sendAs(new EventRequest.Agent("test:1:a", null, null, null, "test:1"), "agent.started");
    jdbc.sql("UPDATE agents SET state = 'lost_signal' WHERE agent_key = 'test:1'").update();

    // Only the sub-agent's first event named its parent. Later ones still count for it.
    send("test:1:a", "task.started");

    assertThat(column("test:1", "state")).isEqualTo("active");
  }

  @Test
  void aClosedParentStaysOfflineWhateverItsSubAgentReports() {
    send("test:1", "agent.started");
    sendAs(new EventRequest.Agent("test:1:a", null, null, null, "test:1"), "task.started");
    send("test:1", "agent.stopped");

    at("21:01:00");
    send("test:1:a", "tool.started");

    assertState("test:1", "offline", "21:00:00");
    assertThat(time("test:1", "last_event_at")).isEqualTo(onTheDay("21:00:00"));
    // It reports something, so it did not end with its session after all.
    assertState("test:1:a", "active", "21:01:00");
  }

  @Test
  void subAgentsGoOfflineTogetherWithTheirSession() {
    send("test:1", "agent.started");
    sendAs(new EventRequest.Agent("test:1:a", null, null, null, "test:1"), "tool.started");
    sendAs(new EventRequest.Agent("test:1:b", null, null, null, "test:1:a"), "input.required");
    sendAs(new EventRequest.Agent("test:1:c", null, null, null, "test:1"), "agent.started");
    send("test:1:c", "agent.stopped");
    sendAs(new EventRequest.Agent("test:2:a", null, null, null, "test:2"), "task.started");

    at("21:01:00");
    send("test:1", "agent.stopped");

    assertState("test:1:a", "offline", "21:01:00");
    assertState("test:1:b", "offline", "21:01:00");
    // This one had already ended, and the next one belongs to another session.
    assertState("test:1:c", "offline", "21:00:00");
    assertState("test:2:a", "active", "21:00:00");
    assertThat(
            jdbc.sql(
                    """
                    SELECT agent_key || ' ' || (payload ->> 'reason') FROM events
                    WHERE type = 'system.offline' ORDER BY id
                    """)
                .query(String.class)
                .list())
        .containsExactly("test:1:a parent_stopped", "test:1:b parent_stopped");
  }

  @Test
  void aToolThatFinishesLateDoesNotReopenAnAgentThatStopped() {
    sendAs(new EventRequest.Agent("test:1:a", null, null, null, "test:1"), "tool.started");
    send("test:1:a", "agent.stopped");

    at("21:00:01");
    send("test:1:a", "tool.finished", Map.of("tool", "Report", "outcome", "ok"));

    assertState("test:1:a", "offline", "21:00:00");
    assertThat(time("test:1:a", "last_event_at")).isEqualTo(clock.instant());
    // A second late one meets the same rule.
    send("test:1:a", "tool.finished");
    assertState("test:1:a", "offline", "21:00:00");

    at("21:01:00");
    send("test:1:a", "tool.started");
    assertState("test:1:a", "active", "21:01:00");
  }

  @Test
  void aToolThatFinishesLateDoesNotReopenASubAgentThatEndedWithItsSession() {
    send("test:1", "agent.started");
    sendAs(new EventRequest.Agent("test:1:a", null, null, null, "test:1"), "tool.started");
    send("test:1", "agent.stopped");

    at("21:00:01");
    send("test:1:a", "tool.finished");

    assertState("test:1:a", "offline", "21:00:00");
  }

  @Test
  void aToolThatFinishesLateDoesNotCloseSubAgentsAgain() {
    send("test:1", "agent.started");
    sendAs(new EventRequest.Agent("test:1:a", null, null, null, "test:1"), "task.started");
    send("test:1", "agent.stopped");
    send("test:1:a", "tool.started");

    send("test:1", "tool.finished");

    assertThat(column("test:1", "state")).isEqualTo("offline");
    assertThat(column("test:1:a", "state")).isEqualTo("active");
  }

  @Test
  void aSubAgentThatStopsLeavesItsSessionAndTheOthersAlone() {
    send("test:1", "task.started");
    sendAs(new EventRequest.Agent("test:1:a", null, null, null, "test:1"), "task.started");
    sendAs(new EventRequest.Agent("test:1:b", null, null, null, "test:1"), "task.started");

    send("test:1:a", "agent.stopped");

    assertThat(column("test:1", "state")).isEqualTo("active");
    assertThat(column("test:1:b", "state")).isEqualTo("active");
  }

  @Test
  void aClosedParentComesBackWithItsOwnNextEvent() {
    send("test:1", "agent.stopped");
    at("21:01:00");
    send("test:1", "agent.started");
    assertState("test:1", "idle", "21:01:00");

    // It is open again, so its sub-agent counts again.
    at("21:02:00");
    sendAs(new EventRequest.Agent("test:1:a", null, null, null, "test:1"), "task.started");
    assertThat(time("test:1", "last_event_at")).isEqualTo(clock.instant());
  }

  @Test
  void anAgentThatIsFirstHeardOfWhenItEndsIsNotShown() {
    send("test:1", "agent.stopped");

    assertThat(agentKeys()).isEmpty();
    // The log still tells that it was received.
    assertThat(jdbc.sql("SELECT type FROM events").query(String.class).list())
        .containsExactly("agent.stopped");

    // It can still be opened again and do something.
    send("test:1", "agent.started");
    assertThat(agentKeys()).containsExactly("test:1");
  }

  @Test
  void theEndOfAnUnknownAgentStillCountsForTheOthers() {
    sendAs(new EventRequest.Agent("test:1:a", null, null, null, "test:1"), "task.started");
    send("test:1", "agent.stopped");
    assertThat(column("test:1:a", "state")).isEqualTo("offline");

    send("test:2", "task.started");
    at("21:04:00");
    sendAs(new EventRequest.Agent("test:2:a", null, null, null, "test:2"), "agent.stopped");
    assertThat(time("test:2", "last_event_at")).isEqualTo(clock.instant());
    assertThat(agentKeys()).containsExactly("test:1:a", "test:2");
  }

  @Test
  void aSubAgentMayAppearBeforeItsParent() {
    sendAs(new EventRequest.Agent("test:1:a", null, null, null, "test:1"), "agent.started");

    assertThat(jdbc.sql("SELECT agent_key FROM agents").query(String.class).list())
        .containsExactly("test:1:a");
  }

  @Test
  void aHeartbeatRestartsTheQuietTimerAndNothingElse() {
    send("test:1", "tool.started", Map.of("tool", "Bash"));

    at("21:02:00");
    send("test:1", "agent.heartbeat");

    assertState("test:1", "active", "21:00:00");
    assertThat(time("test:1", "last_event_at")).isEqualTo(clock.instant());
    assertThat(column("test:1", "last_event_type")).isEqualTo("tool.started");
  }

  @Test
  void remembersDetailsThatLaterEventsLeaveOut() {
    sendAs(new EventRequest.Agent("test:1", "KESTREL", "aegis", "main", null), "agent.started");
    send("test:1", "task.started");

    assertThat(column("test:1", "name")).isEqualTo("KESTREL");
    assertThat(column("test:1", "squad")).isEqualTo("aegis");
    assertThat(column("test:1", "role")).isEqualTo("main");
  }

  @Test
  void givesANamelessAgentANameAndKeepsIt() {
    send("test:1", "agent.started");
    String name = column("test:1", "name");
    send("test:1", "task.started");

    assertThat(name).isNotBlank();
    assertThat(column("test:1", "name")).isEqualTo(name);
  }

  @Test
  void namesSubAgentsAfterTheirRole() {
    send("test:1", "agent.started");
    for (String key : new String[] {"test:1:a", "test:1:b"}) {
      sendAs(new EventRequest.Agent(key, null, null, "Explore", "test:1"), "agent.started");
      // The number is not used again, or two lines in the log would seem to be about one agent.
      send(key, "agent.stopped");
    }
    sendAs(new EventRequest.Agent("test:2:a", null, null, "Explore", "test:2"), "agent.started");
    sendAs(new EventRequest.Agent("test:1:c", "SCOUT", null, "Explore", "test:1"), "agent.started");

    assertThat(column("test:1:a", "name")).isEqualTo("Explore 1");
    assertThat(column("test:1:b", "name")).isEqualTo("Explore 2");
    assertThat(column("test:2:a", "name")).isEqualTo("Explore 1");
    assertThat(column("test:1:c", "name")).isEqualTo("SCOUT");
  }

  @Test
  void aResumedSessionDoesNotShareItsNameWithANewerOne() {
    send("test:1", "agent.started");
    send("test:1", "agent.stopped");
    // Both keys lead to the same place in the list of names.
    String other =
        IntStream.range(0, 1000)
            .mapToObj(i -> "other:" + i)
            .filter(key -> (key.hashCode() - "test:1".hashCode()) % 50 == 0)
            .findFirst()
            .orElseThrow();
    send(other, "agent.started");

    send("test:1", "agent.started");

    assertThat(column(other, "name")).isNotEqualTo(column("test:1", "name"));
  }

  @Test
  void aRepeatedEventChangesNothing() {
    EventRequest started = event(agent("test:1"), "task.started", Map.of());
    events.receive(started);
    send("test:1", "task.completed");

    events.receive(started);

    assertThat(column("test:1", "state")).isEqualTo("idle");
  }

  private void at(String time) {
    when(clock.instant()).thenReturn(onTheDay(time));
  }

  private static Instant onTheDay(String time) {
    return Instant.parse("2026-12-27T" + time + "Z");
  }

  private void send(String key, String type) {
    send(key, type, Map.of());
  }

  private void send(String key, String type, Map<String, Object> payload) {
    events.receive(event(agent(key), type, payload));
  }

  private void sendAs(EventRequest.Agent agent, String type) {
    events.receive(event(agent, type, Map.of()));
  }

  private static EventRequest.Agent agent(String key) {
    return new EventRequest.Agent(key, null, null, null, null);
  }

  /** The sender's clock is wrong on purpose. It must not matter. */
  private static EventRequest event(
      EventRequest.Agent agent, String type, Map<String, Object> payload) {
    OffsetDateTime wrongTime = OffsetDateTime.parse("2020-01-01T00:00:00Z");
    return new EventRequest(1, UUID.randomUUID(), wrongTime, "test", agent, type, payload);
  }

  private void assertState(String key, String state, String since) {
    assertThat(column(key, "state")).isEqualTo(state);
    assertThat(time(key, "state_since")).isEqualTo(onTheDay(since));
  }

  private List<String> agentKeys() {
    return jdbc.sql("SELECT agent_key FROM agents ORDER BY agent_key").query(String.class).list();
  }

  private String column(String key, String column) {
    return (String) row(key).get(column);
  }

  private Instant time(String key, String column) {
    return ((java.sql.Timestamp) row(key).get(column)).toInstant();
  }

  private Map<String, Object> row(String key) {
    return jdbc.sql("SELECT * FROM agents WHERE agent_key = ?").param(key).query().singleRow();
  }
}
