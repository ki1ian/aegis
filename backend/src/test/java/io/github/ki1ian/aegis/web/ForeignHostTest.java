package io.github.ki1ian.aegis.web;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.ki1ian.aegis.TestDatabase;
import java.io.IOException;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

/** No address of the real server says anything to a website that borrowed this computer. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Import(TestDatabase.class)
@Tag("database")
class ForeignHostTest {

  @LocalServerPort private int port;

  @ParameterizedTest
  @ValueSource(
      strings = {
        "GET /",
        "GET /index.html",
        "GET /assets/index-1a2b3c.js",
        "GET /api/v1/agents",
        "PUT /api/v1/agents/a/name",
        "GET /api/v1/events",
        "POST /api/v1/events",
        "GET /api/v1/telemetry",
        "GET /api/v1/stream",
        "GET /api/v1/openapi",
        "GET /api/docs",
        "GET /swagger-ui/index.html",
        "GET /nothing-here"
      })
  void refusesAForeignName(String request) throws Exception {
    assertThat(send(request, "evil.example:" + port))
        .startsWith("HTTP/1.1 403")
        .contains("\"code\":\"unknown_host\"");
    assertThat(send(request, "localhost:" + port)).doesNotStartWith("HTTP/1.1 403");
  }

  /** By hand, because Java's own client does not let a test choose the Host header. */
  private String send(String request, String host) throws IOException {
    try (var socket = new Socket("127.0.0.1", port)) {
      socket.setSoTimeout(5000);
      var head =
          request
              + " HTTP/1.1\r\nHost: "
              + host
              + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
      socket.getOutputStream().write(head.getBytes(StandardCharsets.US_ASCII));
      var answer = socket.getInputStream();
      var status = new String(answer.readNBytes(12), StandardCharsets.UTF_8);
      // Only a refusal is read to its end, because the live stream has none.
      return status.endsWith("403")
          ? status + new String(answer.readAllBytes(), StandardCharsets.UTF_8)
          : status;
    }
  }
}
