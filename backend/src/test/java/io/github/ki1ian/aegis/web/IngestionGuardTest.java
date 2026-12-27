package io.github.ki1ian.aegis.web;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class IngestionGuardTest {

  private static final String KEY = "0123456789abcdef";

  @Test
  void refusesToStartWithAShortKey() {
    assertThatThrownBy(() -> new IngestionGuard(""))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("API_KEY");
  }

  @Test
  void refusesABodyOfUnknownLength() {
    var request = new MockHttpServletRequest("POST", "/api/v1/events");
    request.addHeader(IngestionGuard.KEY_HEADER, KEY);

    assertThatThrownBy(() ->
            new IngestionGuard(KEY).preHandle(request, new MockHttpServletResponse(), new Object()))
        .isInstanceOf(ApiException.class)
        .hasMessageContaining("Content-Length");
  }
}
