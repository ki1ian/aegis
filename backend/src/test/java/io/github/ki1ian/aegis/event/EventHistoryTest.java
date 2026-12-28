package io.github.ki1ian.aegis.event;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.ingest.EventService;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** Reading the event log in pages. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@Tag("database")
@Transactional
class EventHistoryTest {

  @Autowired private MockMvc mvc;
  @Autowired private EventService events;
  @Autowired private JdbcClient jdbc;

  @Test
  void showsWhatWasStored() throws Exception {
    send("test:1", "tool.started", Map.of("tool", "Bash"));

    mvc.perform(get("/api/v1/events"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.events[0].type").value("tool.started"))
        .andExpect(jsonPath("$.events[0].agent_key").value("test:1"))
        .andExpect(jsonPath("$.events[0].payload.tool").value("Bash"))
        .andExpect(jsonPath("$.next_before").isEmpty());
  }

  @Test
  void readsOnWithoutGapsOrRepeatsWhileNewEventsArrive() throws Exception {
    send("test:1", "agent.started", Map.of());
    send("test:1", "task.started", Map.of());
    send("test:1", "task.completed", Map.of());

    String firstPage = body("/api/v1/events?limit=2");
    send("test:1", "agent.stopped", Map.of());
    Number next = JsonPath.read(firstPage, "$.next_before");
    String secondPage = body("/api/v1/events?limit=2&before=" + next);

    assertThat(types(firstPage)).containsExactly("task.completed", "task.started");
    assertThat(types(secondPage)).containsExactly("agent.started");
    assertThat((Object) JsonPath.read(secondPage, "$.next_before")).isNull();
  }

  @Test
  void showsOnlyTheAgentAskedFor() throws Exception {
    send("test:1", "agent.started", Map.of());
    send("test:2", "task.started", Map.of());

    assertThat(types(body("/api/v1/events?agent=test:2"))).containsExactly("task.started");
  }

  @Test
  void filtersByType() throws Exception {
    send("test:1", "task.started", Map.of());
    send("test:1", "task.failed", Map.of());
    send("test:1", "agent.stopped", Map.of());

    assertThat(types(body("/api/v1/events?type=task.failed"))).containsExactly("task.failed");
    assertThat(types(body("/api/v1/events?type=task.failed&type=agent.stopped")))
        .containsExactly("agent.stopped", "task.failed");
    assertThat(types(body("/api/v1/events?type=task.exploded"))).isEmpty();
  }

  @ParameterizedTest
  @CsvSource({
    "bash, 1",
    "BASH, 1",
    "as, 1",
    "error, 1",
    "rate_limit, 2",
    "kestrel, 1 2",
    "shop, 1 2",
    "test:2, 3",
    "shop bash, 1",
    "bash shop, 1",
    "bash heron, ''",
    "%, ''",
    "r_te, ''",
    "'\\', ''",
    "' ', 1 2 3",
  })
  void findsWords(String text, String expected) throws Exception {
    var kestrel = new EventRequest.Agent("test:1", "KESTREL", "web-shop", null, null);
    send(kestrel, "tool.finished", Map.of("tool", "Bash", "outcome", "error"));
    send(kestrel, "task.failed", Map.of("reason", "rate_limit"));
    send("test:2", "agent.heartbeat", Map.of());
    List<String> all = types(body("/api/v1/events"));

    String page =
        mvc.perform(get("/api/v1/events").param("text", text))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();

    // The events are numbered from the oldest to the newest.
    assertThat(types(page).reversed().stream().map(type -> "" + (3 - all.indexOf(type))))
        .containsExactly(expected.isEmpty() ? new String[0] : expected.split(" "));
  }

  @Test
  void findsAnAgentByTheNamePeopleSee() throws Exception {
    send(new EventRequest.Agent("test:1", "KESTREL", null, null, null), "task.started", Map.of());
    mvc.perform(
            put("/api/v1/agents/test:1/name")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"Reviewer\"}"))
        .andExpect(status().isOk());

    assertThat(types(body("/api/v1/events?text=reviewer"))).containsExactly("task.started");
    assertThat(types(body("/api/v1/events?text=kestrel"))).isEmpty();
  }

  @Test
  void filtersByTime() throws Exception {
    send("test:1", "agent.started", Map.of());
    send("test:1", "task.started", Map.of());
    send("test:1", "task.completed", Map.of());
    arrivedAt("agent.started", "2026-12-27T22:00:00Z");
    arrivedAt("task.started", "2026-12-27T23:00:00Z");
    arrivedAt("task.completed", "2026-12-28T00:00:00Z");

    assertThat(types(body("/api/v1/events?from=2026-12-27T23:00:00Z")))
        .containsExactly("task.completed", "task.started");
    assertThat(types(body("/api/v1/events?to=2026-12-27T23:00:00Z")))
        .containsExactly("agent.started");
    assertThat(types(body("/api/v1/events?from=2026-12-27T22:30:00Z&to=2026-12-27T23:30:00Z")))
        .containsExactly("task.started");
  }

  @Test
  void readsOnInsideAFilter() throws Exception {
    send("test:1", "task.failed", Map.of("reason", "first"));
    send("test:1", "task.started", Map.of());
    send("test:1", "task.failed", Map.of("reason", "second"));

    String firstPage = body("/api/v1/events?type=task.failed&limit=1");
    Number next = JsonPath.read(firstPage, "$.next_before");
    String secondPage = body("/api/v1/events?type=task.failed&limit=1&before=" + next);

    assertThat((String) JsonPath.read(firstPage, "$.events[0].payload.reason")).isEqualTo("second");
    assertThat((String) JsonPath.read(secondPage, "$.events[0].payload.reason")).isEqualTo("first");
    assertThat((Object) JsonPath.read(secondPage, "$.next_before")).isNull();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"limit=0", "limit=201", "limit=many", "before=yesterday", "from=yesterday"})
  void refusesAPageThatMakesNoSense(String query) throws Exception {
    mvc.perform(get("/api/v1/events?" + query)).andExpect(status().isBadRequest());
  }

  private String body(String url) throws Exception {
    return mvc.perform(get(url)).andReturn().getResponse().getContentAsString();
  }

  private static List<String> types(String page) {
    return JsonPath.read(page, "$.events[*].type");
  }

  private void arrivedAt(String type, String time) {
    jdbc.sql("UPDATE events SET received_at = ?::timestamptz WHERE type = ?")
        .params(time, type)
        .update();
  }

  private void send(String key, String type, Map<String, Object> payload) {
    send(new EventRequest.Agent(key, null, null, null, null), type, payload);
  }

  private void send(EventRequest.Agent agent, String type, Map<String, Object> payload) {
    events.receive(
        new EventRequest(
            1,
            UUID.randomUUID(),
            OffsetDateTime.parse("2026-12-27T21:00:00Z"),
            "test",
            agent,
            type,
            payload));
  }
}
