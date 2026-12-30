package io.github.ki1ian.aegis.ingest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.agent.SilenceCheck;
import io.github.ki1ian.aegis.event.EventRequest;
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
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

/** Time passes, nothing arrives, and the check notices. Uses the real limits. */
@SpringBootTest
@Import(TestDatabase.class)
@Tag("database")
@Transactional
class SilenceCheckTest {

  @Autowired private EventService events;
  @Autowired private SilenceCheck check;
  @Autowired private JdbcClient jdbc;
  @MockitoBean private Clock clock;

  @BeforeEach
  void startTheClock() {
    at("10:00:00");
  }

  @Test
  void aCrashedAgentIsLostAndLaterOffline() {
    send("test:1", null, "task.started");

    checkAt("10:04:59");
    assertThat(state("test:1")).isEqualTo("active");

    checkAt("10:05:00");
    assertThat(state("test:1")).isEqualTo("lost_signal");

    checkAt("11:59:59");
    assertThat(state("test:1")).isEqualTo("lost_signal");

    checkAt("12:00:00");
    assertThat(state("test:1")).isEqualTo("offline");
  }

  @Test
  void eachChangeIsWrittenToTheHistoryOnce() {
    send("test:1", null, "task.started");

    checkAt("10:05:00");
    checkAt("10:05:10");
    checkAt("12:00:00");
    checkAt("12:00:10");

    assertThat(history()).containsExactly("task.started", "system.signal_lost", "system.offline");
  }

  @Test
  void aLostAgentComesBackWithItsNextEvent() {
    send("test:1", null, "task.started");
    checkAt("10:05:00");

    send("test:1", null, "tool.started");

    assertThat(state("test:1")).isEqualTo("active");
  }

  @Test
  void anAgentThatOnlyWentSilentComesBackWhenItsToolFinishes() {
    send("test:1", null, "tool.started");
    checkAt("10:15:00");
    checkAt("12:00:00");
    assertThat(state("test:1")).isEqualTo("offline");

    send("test:1", null, "tool.finished");

    assertThat(state("test:1")).isEqualTo("active");
  }

  @Test
  void aRunningToolGetsMoreTime() {
    send("test:1", null, "tool.started");

    checkAt("10:14:59");
    assertThat(state("test:1")).isEqualTo("active");

    checkAt("10:15:00");
    assertThat(state("test:1")).isEqualTo("lost_signal");
  }

  @Test
  void aQuietParentIsNotLostWhileItsSubAgentWorks() {
    send("test:1", null, "task.started");
    at("10:04:00");
    send("test:1:a", "test:1", "task.started");

    checkAt("10:06:00");

    assertThat(state("test:1")).isEqualTo("active");
  }

  @Test
  void aParentThatOnlyWentSilentComesBackWithItsSubAgent() {
    send("test:1", null, "task.completed");
    checkAt("10:30:00");
    assertThat(state("test:1")).isEqualTo("offline");

    send("test:1:a", "test:1", "task.started");

    assertThat(state("test:1")).isEqualTo("idle");
  }

  @Test
  void aRequestForAPersonStaysOnTheListThroughTheWorkday() {
    send("test:1", null, "input.required");

    checkAt("21:59:59");
    assertThat(state("test:1")).isEqualTo("waiting");

    checkAt("22:00:00");
    assertThat(state("test:1")).isEqualTo("offline");
  }

  private void at(String time) {
    when(clock.instant()).thenReturn(Instant.parse("2026-12-27T" + time + "Z"));
  }

  private void checkAt(String time) {
    at(time);
    check.run();
  }

  private void send(String key, String parentKey, String type) {
    events.receive(
        new EventRequest(
            1,
            UUID.randomUUID(),
            OffsetDateTime.parse("2026-12-27T10:00:00Z"),
            "test",
            new EventRequest.Agent(key, null, null, null, parentKey),
            type,
            Map.of()));
  }

  private String state(String key) {
    return jdbc.sql("SELECT state FROM agents WHERE agent_key = ?")
        .param(key)
        .query(String.class)
        .single();
  }

  private List<String> history() {
    return jdbc.sql("SELECT type FROM events ORDER BY id").query(String.class).list();
  }
}
