package io.github.ki1ian.aegis.agent;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.event.EventRequest;
import io.github.ki1ian.aegis.ingest.EventService;
import java.time.OffsetDateTime;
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
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/** Reading and renaming agents, from the request to the database and back. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@Tag("database")
@Transactional
class AgentApiTest {

  @Autowired private MockMvc mvc;
  @Autowired private EventService events;
  @Autowired private AgentStore agents;

  @Test
  void theListIsEmptyAtFirst() throws Exception {
    mvc.perform(get("/api/v1/agents"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.agents").isEmpty());
  }

  @Test
  void listsAgentsWithTheirState() throws Exception {
    send("test:1", "KESTREL", "task.started");
    send("test:2", null, "input.required");

    mvc.perform(get("/api/v1/agents"))
        .andExpect(jsonPath("$.agents", hasSize(2)))
        .andExpect(jsonPath("$.agents[0].key").value("test:1"))
        .andExpect(jsonPath("$.agents[0].name").value("KESTREL"))
        .andExpect(jsonPath("$.agents[0].renamed").value(false))
        .andExpect(jsonPath("$.agents[0].state").value("active"))
        .andExpect(jsonPath("$.agents[0].last_event_type").value("task.started"))
        .andExpect(jsonPath("$.agents[1].state").value("waiting"));
  }

  @Test
  void aChosenNameWinsOverNamesTheToolSendsLater() throws Exception {
    send("test:1", "KESTREL", "agent.started");

    rename("test:1", "{\"name\": \" Reviewer \"}")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("Reviewer"))
        .andExpect(jsonPath("$.renamed").value(true));
    send("test:1", "OSPREY", "task.started");

    mvc.perform(get("/api/v1/agents/test:1"))
        .andExpect(jsonPath("$.name").value("Reviewer"))
        .andExpect(jsonPath("$.state").value("active"));
  }

  @Test
  void removingTheChosenNameBringsTheOwnNameBack() throws Exception {
    send("test:1", "KESTREL", "agent.started");
    rename("test:1", "{\"name\": \"First\"}");
    rename("test:1", "{\"name\": \"Second\"}");

    mvc.perform(delete("/api/v1/agents/test:1/name"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("KESTREL"))
        .andExpect(jsonPath("$.renamed").value(false));
  }

  @Test
  void aChosenNameIsNotHandedToANewAgent() throws Exception {
    send("test:1", "KESTREL", "agent.started");
    rename("test:1", "{\"name\": \"HERON\"}");

    assertThat(agents.namesInUse()).containsExactlyInAnyOrder("KESTREL", "HERON");
  }

  @Test
  void anUnknownAgentIsNotFound() throws Exception {
    mvc.perform(get("/api/v1/agents/test:9"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("unknown_agent"));
    mvc.perform(delete("/api/v1/agents/test:9/name")).andExpect(status().isNotFound());
    rename("test:9", "{\"name\": \"Reviewer\"}").andExpect(status().isNotFound());
  }

  @ParameterizedTest
  @ValueSource(strings = {"{}", "{\"name\": \"  \"}", "{\"name\": \"a\\nb\"}"})
  void refusesANameThatCannotBeShown(String body) throws Exception {
    send("test:1", "KESTREL", "agent.started");

    rename("test:1", body)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("name"));
  }

  private ResultActions rename(String key, String body) throws Exception {
    return mvc.perform(
        put("/api/v1/agents/{key}/name", key)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body));
  }

  private void send(String key, String name, String type) {
    events.receive(
        new EventRequest(
            1,
            UUID.randomUUID(),
            OffsetDateTime.parse("2026-12-27T21:00:00Z"),
            "test",
            new EventRequest.Agent(key, name, null, null, null),
            type,
            Map.of()));
  }
}
