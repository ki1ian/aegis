package io.github.ki1ian.aegis.web;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class IngestionGuardTest {

  private static final String KEY = "0123456789abcdef";

  @Test
  void refusesToStartWithAShortKey() {
    assertThatThrownBy(() -> guard("", 1))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("API_KEY");
  }

  @Test
  void refusesToStartWithALimitThatLetsNothingThrough() {
    assertThatThrownBy(() -> guard(KEY, 0))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("MAX_EVENTS_PER_SECOND");
  }

  @Test
  void refusesABodyOfUnknownLength() {
    var request = new MockHttpServletRequest("POST", "/api/v1/events");
    request.addHeader(IngestionGuard.KEY_HEADER, KEY);

    assertThatThrownBy(
            () -> guard(KEY, 1).preHandle(request, new MockHttpServletResponse(), new Object()))
        .isInstanceOf(ApiException.class)
        .hasMessageContaining("Content-Length");
  }

  private static IngestionGuard guard(String key, int maxEventsPerSecond) {
    return new IngestionGuard(key, maxEventsPerSecond, Clock.systemUTC());
  }
}
