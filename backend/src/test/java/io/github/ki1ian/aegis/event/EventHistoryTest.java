package io.github.ki1ian.aegis.event;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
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

  @ParameterizedTest
  @ValueSource(strings = {"limit=0", "limit=201", "limit=many", "before=yesterday"})
  void refusesAPageThatMakesNoSense(String query) throws Exception {
    mvc.perform(get("/api/v1/events?" + query)).andExpect(status().isBadRequest());
  }

  private String body(String url) throws Exception {
    return mvc.perform(get(url)).andReturn().getResponse().getContentAsString();
  }

  private static List<String> types(String page) {
    return JsonPath.read(page, "$.events[*].type");
  }

  private void send(String key, String type, Map<String, Object> payload) {
    events.receive(
        new EventRequest(
            1,
            UUID.randomUUID(),
            OffsetDateTime.parse("2026-12-27T21:00:00Z"),
            "test",
            new EventRequest.Agent(key, null, null, null, null),
            type,
            payload));
  }
}
