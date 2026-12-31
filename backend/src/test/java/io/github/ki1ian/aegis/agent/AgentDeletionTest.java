package io.github.ki1ian.aegis.agent;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.event.EventRequest;
import io.github.ki1ian.aegis.ingest.EventService;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/** Deleting agents by hand, from the request to the database. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@Tag("database")
@Transactional
class AgentDeletionTest {

  @Autowired private MockMvc mvc;
  @Autowired private EventService events;
  @Autowired private JdbcClient jdbc;

  @Test
  void deletesTheAgentWithEverythingAboutIt() throws Exception {
    send("test:1", null, "agent.started");
    send("test:1", null, "agent.stopped");
    send("test:2", null, "agent.started");
    rename("test:1");
    rename("test:2");

    deleteAgent("test:1").andExpect(status().isNoContent());

    for (String table : List.of("agents", "events", "agent_names")) {
      assertThat(keysIn(table)).as(table).containsExactly("test:2");
    }
    mvc.perform(get("/api/v1/agents/test:1")).andExpect(status().isNotFound());
  }

  @Test
  void takesItsSubAgentsAndTheirsAlong() throws Exception {
    send("test:1", null, "agent.started");
    send("test:1:a", "test:1", "agent.started");
    send("test:1:a:b", "test:1:a", "agent.started");
    send("test:1", null, "agent.stopped");

    deleteAgent("test:1").andExpect(status().isNoContent());

    assertThat(keysIn("agents")).isEmpty();
    assertThat(keysIn("events")).isEmpty();
  }

  @Test
  void aSubAgentCanGoWhileTheAgentItWorkedForStays() throws Exception {
    send("test:1", null, "agent.started");
    send("test:1:a", "test:1", "agent.started");
    send("test:1:a", "test:1", "agent.stopped");

    deleteAgent("test:1:a").andExpect(status().isNoContent());

    assertThat(keysIn("agents")).containsExactly("test:1");
    assertThat(keysIn("events")).containsExactly("test:1");
  }

  @Test
  void refusesAnAgentThatIsNotOffline() throws Exception {
    send("test:1", null, "agent.started");

    deleteAgent("test:1")
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("agent_not_offline"));

    assertThat(keysIn("agents")).containsExactly("test:1");
    assertThat(keysIn("events")).containsExactly("test:1");
  }

  @Test
  void refusesAnAgentWithASubAgentThatIsStillWorking() throws Exception {
    send("test:1", null, "agent.started");
    send("test:1", null, "agent.stopped");
    send("test:1:a", "test:1", "task.started");

    deleteAgent("test:1").andExpect(status().isConflict());

    assertThat(keysIn("agents")).containsExactly("test:1", "test:1:a");
  }

  @Test
  void agentsThatNameEachOtherAsParentAreDeletedTogether() throws Exception {
    send("test:1", "test:2", "agent.started");
    send("test:2", "test:1", "agent.started");
    jdbc.sql("UPDATE agents SET state = 'offline'").update();

    deleteAgent("test:1").andExpect(status().isNoContent());

    assertThat(keysIn("agents")).isEmpty();
  }

  @Test
  void anUnknownAgentIsNotFound() throws Exception {
    deleteAgent("test:9")
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("unknown_agent"));
  }

  @Test
  void aDeletedAgentThatReportsAgainIsNew() throws Exception {
    send("test:1", null, "agent.started");
    send("test:1", null, "agent.stopped");
    rename("test:1");
    deleteAgent("test:1");

    send("test:1", null, "agent.started");

    mvc.perform(get("/api/v1/agents/test:1"))
        .andExpect(jsonPath("$.state").value("idle"))
        .andExpect(jsonPath("$.renamed").value(false));
    assertThat(keysIn("events")).containsExactly("test:1");
  }

  private ResultActions deleteAgent(String key) throws Exception {
    return mvc.perform(delete("/api/v1/agents/{key}", key));
  }

  private void rename(String key) throws Exception {
    mvc.perform(
            put("/api/v1/agents/{key}/name", key)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"Reviewer\"}"))
        .andExpect(status().isOk());
  }

  private List<String> keysIn(String table) {
    return jdbc.sql("SELECT DISTINCT agent_key FROM " + table + " ORDER BY agent_key")
        .query(String.class)
        .list();
  }

  private void send(String key, String parentKey, String type) {
    events.receive(
        new EventRequest(
            1,
            UUID.randomUUID(),
            OffsetDateTime.parse("2026-12-31T10:00:00Z"),
            "test",
            new EventRequest.Agent(key, null, null, null, parentKey),
            type,
            Map.of()));
  }
}
