package io.github.ki1ian.aegis.ingest;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.ki1ian.aegis.TestDatabase;
import io.github.ki1ian.aegis.event.EventRequest;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

/** What ends up in a real database after an event is received. */
@SpringBootTest
@Import(TestDatabase.class)
@Tag("database")
@Transactional
class EventStorageTest {

  @Autowired private EventService events;
  @Autowired private JdbcClient jdbc;
  @Autowired private ObjectMapper json;

  private String example;

  @BeforeEach
  void readTheDocumentedExample() throws Exception {
    example = Files.readString(Path.of("../docs/examples/event.json"));
  }

  @Test
  void storesTheDocumentedExample() {
    assertThat(events.receive(parse(example))).isTrue();

    var row = jdbc.sql("SELECT * FROM events").query().singleRow();
    assertThat(row)
        .containsEntry("source", "example")
        .containsEntry("agent_key", "example:3f2a9c1e")
        .containsEntry("agent_name", "KESTREL")
        .containsEntry("squad", "aegis")
        .containsEntry("agent_role", null)
        .containsEntry("parent_key", null)
        .containsEntry("type", "input.required");
    assertThat(storedPayload()).isEqualTo("{\"kind\": \"approval\", \"tool\": \"Bash\"}");
  }

  @Test
  void storesARepeatedEventOnce() {
    assertThat(events.receive(parse(example))).isTrue();
    assertThat(events.receive(parse(example))).isFalse();

    assertThat(jdbc.sql("SELECT count(*) FROM events").query(Integer.class).single()).isEqualTo(1);
  }

  @Test
  void neverStoresFieldsOutsideTheFormat() {
    String chatty =
        example
            .replace("\"kind\":", "\"command\": \"SECRET\", \"outcome\": \"SECRET\", \"kind\":")
            .replace("\"source\":", "\"prompt\": \"SECRET\", \"source\":");
    assertThat(chatty).contains("SECRET");

    events.receive(parse(chatty));

    String everythingStored =
        jdbc.sql("SELECT events::text FROM events").query(String.class).single();
    assertThat(everythingStored).doesNotContain("SECRET").contains("approval");
  }

  private EventRequest parse(String body) {
    return json.readValue(body, EventRequest.class);
  }

  private String storedPayload() {
    return jdbc.sql("SELECT payload::text FROM events").query(String.class).single();
  }
}
