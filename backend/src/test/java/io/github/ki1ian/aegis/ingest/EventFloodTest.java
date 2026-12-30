package io.github.ki1ian.aegis.ingest;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.ki1ian.aegis.agent.AgentTracker;
import io.github.ki1ian.aegis.event.EventHistory;
import io.github.ki1ian.aegis.event.EventStore;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** More events than the server is set to take: one per second, and two at once. */
@WebMvcTest(EventController.class)
@Import(EventService.class)
@TestPropertySource(properties = "ingestion.max-events-per-second=1")
class EventFloodTest {

  /** Time stands still, so the result does not depend on how fast the test runs. */
  @TestConfiguration
  static class StoppedClock {
    @Bean
    @Primary
    Clock stoppedClock() {
      return Clock.fixed(Instant.parse("2026-12-27T21:00:00Z"), ZoneOffset.UTC);
    }
  }

  @Autowired private MockMvc mvc;
  @MockitoBean private EventStore store;
  @MockitoBean private EventHistory history;
  @MockitoBean private AgentTracker agents;

  @Test
  void refusesWhatIsOverTheLimit() throws Exception {
    when(store.save(any(), any(), any(), any())).thenReturn(true);

    // A wrong key costs nothing, or strangers could block the real senders.
    for (int i = 0; i < 5; i++) {
      send("wrong-key").andExpect(status().isUnauthorized());
    }
    send("test-key-for-tests-only").andExpect(status().isCreated());
    send("test-key-for-tests-only").andExpect(status().isCreated());
    send("test-key-for-tests-only")
        .andExpect(status().isTooManyRequests())
        .andExpect(header().string("Retry-After", "1"))
        .andExpect(jsonPath("$.code").value("too_many_events"));
  }

  private ResultActions send(String key) throws Exception {
    return mvc.perform(
        post("/api/v1/events")
            .header("X-Aegis-Key", key)
            .contentType(MediaType.APPLICATION_JSON)
            .content(Files.readString(Path.of("../docs/examples/event.json"))));
  }
}
