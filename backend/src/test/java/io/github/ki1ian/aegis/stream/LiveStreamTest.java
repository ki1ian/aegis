package io.github.ki1ian.aegis.stream;

import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.agent.CleanUp;
import io.github.ki1ian.aegis.event.EventRequest;
import io.github.ki1ian.aegis.ingest.EventService;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Follows the stream over a real connection, the way a browser does. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Import(TestDatabase.class)
@Tag("database")
@Timeout(20)
class LiveStreamTest {

  @LocalServerPort private int port;
  @Autowired private EventService events;
  @Autowired private CleanUp cleanUp;
  @Autowired private JdbcClient jdbc;

  @BeforeEach
  void startEmpty() {
    jdbc.sql("TRUNCATE events, agents, agent_names").update();
  }

  @Test
  void startsWithASnapshotOfEverything() throws Exception {
    send("test:1", "KÄUZCHEN", "task.started");
    send("test:2", "HERON", "input.required");

    try (Connection stream = new Connection()) {
      Message first = stream.next();

      assertThat(first.name()).isEqualTo("snapshot");
      assertThat(first.<List<String>>read("$.agents[*].name")).containsExactly("KÄUZCHEN", "HERON");
      assertThat(first.<List<String>>read("$.events[*].type"))
          .containsExactly("input.required", "task.started");
    }
  }

  @Test
  void thenSendsOnlyWhatChanged() throws Exception {
    send("test:1", "KESTREL", "agent.started");
    send("test:2", "HERON", "agent.started");

    try (Connection stream = new Connection()) {
      stream.next();
      send("test:2", null, "task.started");
      Message update = stream.next();

      assertThat(update.name()).isEqualTo("update");
      assertThat(update.<List<String>>read("$.agents[*].key")).containsExactly("test:2");
      assertThat(update.<String>read("$.agents[0].state")).isEqualTo("active");
      assertThat(update.<List<String>>read("$.events[*].type")).containsExactly("task.started");
    }
  }

  @Test
  void sendsANewName() throws Exception {
    send("test:1", "KESTREL", "agent.started");

    try (Connection stream = new Connection()) {
      stream.next();
      rename("test:1", "Reviewer");
      Message update = stream.next();

      assertThat(update.<String>read("$.agents[0].name")).isEqualTo("Reviewer");
      assertThat(update.<List<Object>>read("$.events")).isEmpty();
    }
  }

  @Test
  void sendsANewSnapshotAfterOldAgentsWereDeleted() throws Exception {
    send("test:1", null, "agent.started");
    send("test:1", null, "agent.stopped");
    send("test:2", null, "agent.started");
    jdbc.sql("UPDATE events SET received_at = '2020-01-01' WHERE agent_key = 'test:1'").update();

    try (Connection stream = new Connection()) {
      stream.next();
      cleanUp.run();
      Message message = stream.next();

      assertThat(message.name()).isEqualTo("snapshot");
      assertThat(message.<List<String>>read("$.agents[*].key")).containsExactly("test:2");

      send("test:2", null, "task.started");
      assertThat(stream.next().name()).isEqualTo("update");
    }
  }

  @Test
  void sendsANewSnapshotAfterAnAgentWasDeletedByHand() throws Exception {
    send("test:1", null, "agent.started");
    send("test:1", null, "agent.stopped");
    send("test:2", null, "agent.started");

    try (Connection stream = new Connection();
        HttpClient client = HttpClient.newHttpClient()) {
      stream.next();
      client.send(
          HttpRequest.newBuilder(address("/api/v1/agents/test:1")).DELETE().build(),
          BodyHandlers.discarding());
      Message message = stream.next();

      assertThat(message.name()).isEqualTo("snapshot");
      assertThat(message.<List<String>>read("$.agents[*].key")).containsExactly("test:2");
      assertThat(message.<List<String>>read("$.events[*].agent_key")).containsExactly("test:2");
    }
  }

  @Test
  void everyEventArrivesOnceAndInOrder() throws Exception {
    try (Connection stream = new Connection()) {
      stream.next();
      Thread sender =
          Thread.ofVirtual()
              .start(() -> {
                for (int i = 0; i < 60; i++) {
                  send("test:" + i, null, "agent.started");
                }
              });

      List<String> arrived = new ArrayList<>();
      while (arrived.size() < 60) {
        arrived.addAll(stream.next().<List<String>>read("$.events[*].agent_key").reversed());
      }
      sender.join();

      List<String> sent =
          jdbc.sql("SELECT agent_key FROM events ORDER BY id").query(String.class).list();
      assertThat(arrived).isEqualTo(sent);
    }
  }

  @Test
  void aNewConnectionKnowsWhatHappenedInBetween() throws Exception {
    send("test:1", null, "task.started");
    try (Connection stream = new Connection()) {
      stream.next();
    }
    send("test:1", null, "task.failed");

    try (Connection stream = new Connection()) {
      assertThat(stream.next().<String>read("$.agents[0].state")).isEqualTo("fault");
    }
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

  private void rename(String key, String name) throws Exception {
    try (HttpClient client = HttpClient.newHttpClient()) {
      client.send(
          HttpRequest.newBuilder(address("/api/v1/agents/" + key + "/name"))
              .header("Content-Type", "application/json")
              .PUT(BodyPublishers.ofString("{\"name\": \"" + name + "\"}"))
              .build(),
          BodyHandlers.discarding());
    }
  }

  private URI address(String path) {
    return URI.create("http://localhost:" + port + path);
  }

  private record Message(String name, String data) {
    <T> T read(String path) {
      return JsonPath.read(data, path);
    }
  }

  private class Connection implements AutoCloseable {

    private final HttpClient client = HttpClient.newHttpClient();
    private final BufferedReader lines;

    Connection() throws Exception {
      var request = HttpRequest.newBuilder(address("/api/v1/stream")).build();
      var body = client.send(request, BodyHandlers.ofInputStream()).body();
      lines = new BufferedReader(new InputStreamReader(body, StandardCharsets.UTF_8));
    }

    /** Waits for the next message, which ends with an empty line. */
    Message next() throws IOException {
      String name = null;
      StringBuilder data = new StringBuilder();
      for (String line = lines.readLine(); !line.isEmpty(); line = lines.readLine()) {
        if (line.startsWith("event:")) {
          name = line.substring("event:".length());
        } else if (line.startsWith("data:")) {
          data.append(line.substring("data:".length()));
        }
      }
      return new Message(name, data.toString());
    }

    @Override
    public void close() {
      client.shutdownNow();
    }
  }
}
