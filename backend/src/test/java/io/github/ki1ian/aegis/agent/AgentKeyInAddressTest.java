package io.github.ki1ian.aegis.agent;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.event.EventRequest;
import io.github.ki1ian.aegis.ingest.EventService;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

/** Any key that is accepted in an event can be asked for. This needs a real web server. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Import(TestDatabase.class)
@Tag("database")
class AgentKeyInAddressTest {

  @LocalServerPort private int port;
  @Autowired private EventService events;

  @ParameterizedTest
  @ValueSource(strings = {"key:plain", "key/with/slash", "key\\backslash", "key;a=b%20?#"})
  void findsTheAgent(String key) throws Exception {
    events.receive(
        new EventRequest(
            1,
            UUID.randomUUID(),
            OffsetDateTime.parse("2026-12-27T21:00:00Z"),
            "test",
            new EventRequest.Agent(key, "KESTREL", null, null, null),
            "agent.started",
            Map.of()));

    String address =
        "http://localhost:"
            + port
            + "/api/v1/agents/"
            + URLEncoder.encode(key, StandardCharsets.UTF_8);
    try (HttpClient client = HttpClient.newHttpClient()) {
      var answer =
          client.send(HttpRequest.newBuilder(URI.create(address)).build(), BodyHandlers.ofString());
      assertThat(answer.statusCode()).isEqualTo(200);
      assertThat(answer.body()).contains("KESTREL");
    }
  }
}
