package io.github.ki1ian.aegis.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.ki1ian.aegis.TestDatabase;
import java.util.List;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** What a visitor of the public demo can do, and what only the simulator can. */
@SpringBootTest(properties = "demo=true")
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@Tag("database")
@Transactional
class DemoModeTest {

  private static final String EVENT =
      """
      {
        "schema_version": 1,
        "event_id": "0b0e7a52-5c0f-4c39-9a3b-6f1f0c7a9d11",
        "occurred_at": "2026-12-31T05:00:00Z",
        "source": "simulator",
        "agent": {"key": "simulator:1"},
        "type": "agent.started"
      }
      """;

  @Autowired private MockMvc mvc;
  @Autowired private JdbcClient jdbc;

  @Value("${ingestion.api-key}")
  private String key;

  @Test
  void saysThatItIsADemo() throws Exception {
    mvc.perform(get("/api/v1/about")).andExpect(jsonPath("$.demo").value(true));
  }

  @ParameterizedTest
  @ValueSource(strings = {"agents", "events", "telemetry", "openapi"})
  void everyoneCanRead(String what) throws Exception {
    mvc.perform(get("/api/v1/" + what)).andExpect(status().isOk());
  }

  @Test
  void nobodyCanChangeAnAgent() throws Exception {
    send(key);
    for (String change :
        List.of(
            "DELETE /api/v1/agents/simulator:1",
            "PUT /api/v1/agents/simulator:1/name",
            "DELETE /api/v1/agents/simulator:1/name")) {
      String[] parts = change.split(" ");
      mvc.perform(
              request(HttpMethod.valueOf(parts[0]), parts[1])
                  .header(IngestionGuard.KEY_HEADER, key)
                  .contentType(MediaType.APPLICATION_JSON)
                  .content("{\"name\": \"MINE\"}"))
          .andExpect(status().isForbidden())
          .andExpect(jsonPath("$.code").value("read_only"));
    }
    assertThat(jdbc.sql("SELECT count(*) FROM agents").query(int.class).single()).isOne();
    assertThat(jdbc.sql("SELECT count(*) FROM agent_names").query(int.class).single()).isZero();
  }

  @Test
  void onlyWhoHasTheKeyCanSendEvents() throws Exception {
    mvc.perform(post("/api/v1/events").contentType(MediaType.APPLICATION_JSON).content(EVENT))
        .andExpect(status().isUnauthorized());
    send("a-key-that-is-only-guessed");
    assertThat(jdbc.sql("SELECT count(*) FROM events").query(int.class).single()).isZero();

    send(key);
    assertThat(jdbc.sql("SELECT count(*) FROM events").query(int.class).single()).isOne();
  }

  private void send(String withKey) throws Exception {
    mvc.perform(
        post("/api/v1/events")
            .header(IngestionGuard.KEY_HEADER, withKey)
            .contentType(MediaType.APPLICATION_JSON)
            .content(EVENT));
  }
}
