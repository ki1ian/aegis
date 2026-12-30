package io.github.ki1ian.aegis.ingest;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.ki1ian.aegis.agent.AgentTracker;
import io.github.ki1ian.aegis.event.EventHistory;
import io.github.ki1ian.aegis.event.EventStore;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** What the endpoint accepts and refuses. The database is replaced by a stand-in. */
@WebMvcTest(EventController.class)
@Import(EventService.class)
class EventEndpointTest {

  private static final String VALID =
      """
      {
        "schema_version": 1,
        "event_id": "0f8e2c1a-5b7d-4c3e-9a21-7d4e5f6a8b90",
        "occurred_at": "2026-12-27T21:00:41Z",
        "source": "test",
        "agent": {"key": "test:1", "parent_key": "test:0"},
        "type": "tool.finished",
        "payload": {"tool": "Bash", "outcome": "ok"}
      }
      """;

  @Autowired private MockMvc mvc;
  @MockitoBean private EventStore store;
  @MockitoBean private EventHistory history;
  @MockitoBean private AgentTracker agents;

  @Test
  void answersCreatedForANewEvent() throws Exception {
    when(store.save(any(), any(), any(), any())).thenReturn(true);

    send(VALID).andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("stored"));
  }

  @Test
  void answersOkForARepeatedEvent() throws Exception {
    when(store.save(any(), any(), any(), any())).thenReturn(false);

    send(VALID).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("duplicate"));
    verifyNoInteractions(agents);
  }

  @Test
  void refusesAMissingKey() throws Exception {
    mvc.perform(post("/api/v1/events").contentType(MediaType.APPLICATION_JSON).content(VALID))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("invalid_key"));
    verifyNoInteractions(store);
  }

  @Test
  void refusesAWrongKey() throws Exception {
    mvc.perform(
            post("/api/v1/events")
                .header("X-Aegis-Key", "not-the-right-key")
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID))
        .andExpect(status().isUnauthorized());
    verifyNoInteractions(store);
  }

  /** Each row breaks one thing in the valid event and names the field that must be reported. */
  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      quoteCharacter = '`',
      textBlock =
          """
          "schema_version": 1              | "schema_version": 2                   | schema_version
          "schema_version": 1,             |                                       | schema_version
          "0f8e2c1a-5b7d-4c3e-9a21-7d4e5f6a8b90" | "not-a-uuid"                    | event_id
          "2026-12-27T21:00:41Z"           | "yesterday"                           | occurred_at
          "2026-12-27T21:00:41Z"           | "+500000-01-01T00:00:00Z"             | occurred_at
          "source": "test"                 | "source": " "                         | source
          "key": "test:1"                  | "key": "a\\u0000b"                    | agent.key
          "key": "test:1",                 |                                       | agent.key
          "parent_key": "test:0"           | "parent_key": ""                      | agent.parent_key
          {"key": "test:1", "parent_key": "test:0"} | null                         | agent
          "tool.finished"                  | "task.finished"                       | type
          "outcome": "ok"                  | "outcome": "maybe"                    | payload.outcome
          """)
  void refusesABrokenEventAndNamesTheField(String original, String broken, String field)
      throws Exception {
    send(VALID.replace(original, broken == null ? "" : broken))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("invalid_event"))
        .andExpect(jsonPath("$.errors.length()").value(1))
        .andExpect(jsonPath("$.errors[0].field").value(field));
    verifyNoInteractions(store);
  }

  @Test
  void listsTheKnownTypesWhenTheTypeIsUnknown() throws Exception {
    send(VALID.replace("tool.finished", "task.finished"))
        .andExpect(jsonPath("$.errors[0].message").value(containsString("task.completed")));
  }

  @Test
  void refusesTextThatIsNotJson() throws Exception {
    send("hello")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("invalid_json"));
  }

  @Test
  void refusesAnEventOverTheSizeLimit() throws Exception {
    send(VALID + " ".repeat(4096))
        .andExpect(status().is(413))
        .andExpect(jsonPath("$.code").value("event_too_large"));
    verifyNoInteractions(store);
  }

  private ResultActions send(String body) throws Exception {
    return mvc.perform(
        post("/api/v1/events")
            .header("X-Aegis-Key", "test-key-for-tests-only")
            .contentType(MediaType.APPLICATION_JSON)
            .content(body));
  }
}
