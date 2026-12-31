package io.github.ki1ian.aegis.stream;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.ki1ian.aegis.TestDatabase;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

/** The live stream only has room for so many pages. */
@SpringBootTest(
    webEnvironment = WebEnvironment.RANDOM_PORT,
    properties = "live-stream.max-viewers=2")
@Import(TestDatabase.class)
@Tag("database")
@Timeout(20)
class ViewerLimitTest {

  @LocalServerPort private int port;

  @Test
  void refusesOneMoreThanAllowed() throws Exception {
    try (HttpClient client = HttpClient.newHttpClient()) {
      assertThat(open(client).statusCode()).isEqualTo(200);
      assertThat(open(client).statusCode()).isEqualTo(200);

      HttpResponse<InputStream> third = open(client);
      assertThat(third.statusCode()).isEqualTo(503);
      assertThat(new String(third.body().readAllBytes(), StandardCharsets.UTF_8))
          .contains("\"code\":\"too_many_viewers\"");

      client.shutdownNow();
    }
  }

  @Test
  void aViewerWhoLeftMakesRoom() {
    var full = new LiveStream(null, null, null, 1);
    var first = new Viewer();
    full.add(first);
    first.close();

    full.add(new Viewer()); // Would be refused if the first one still counted.
  }

  private HttpResponse<InputStream> open(HttpClient client) throws Exception {
    // The header that browsers send for a live stream.
    var request =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/stream"))
            .header("Accept", "text/event-stream")
            .build();
    return client.send(request, BodyHandlers.ofInputStream());
  }
}
