package io.github.ki1ian.aegis.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.ki1ian.aegis.TestDatabase;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.yaml.snakeyaml.Yaml;
import tools.jackson.databind.json.JsonMapper;

/**
 * Keeps {@code docs/openapi.yaml} equal to what the code does. After a change to the API, update
 * the file with {@code ./mvnw test -Dtest=ApiReferenceTest -Dopenapi.update=true}.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@Tag("database")
class ApiReferenceTest {

  private static final Path FILE = Path.of("../docs/openapi.yaml");

  @Autowired private MockMvc mvc;

  @Test
  void theFileInDocsMatchesTheCode() throws Exception {
    String current =
        mvc.perform(get("/api/v1/openapi.yaml"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);

    if (Boolean.getBoolean("openapi.update")) {
      Files.writeString(FILE, current);
    }

    // Compared as data, because the order of the entries means nothing and may vary.
    Object documented = new Yaml().load(Files.readString(FILE));
    assertThat(documented)
        .as("docs/openapi.yaml is out of date. How to update it is written above this test.")
        .isEqualTo(new Yaml().load(current));
  }

  @Test
  void theExampleEventIsTheOneInDocs() throws Exception {
    String example = Files.readString(Path.of("../docs/examples/event.json"));

    mvc.perform(get("/api/v1/openapi"))
        .andExpect(
            jsonPath("$.components.schemas.EventRequest.example")
                .value(new JsonMapper().readValue(example, Map.class)));
  }

  @Test
  void thePageToBrowseItIsThere() throws Exception {
    mvc.perform(get("/api/docs")).andExpect(status().is3xxRedirection());
  }
}
