package io.github.ki1ian.aegis.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class HostCheckTest {

  @ParameterizedTest
  @ValueSource(
      strings = {
        "localhost",
        "LocalHost",
        "127.0.0.1",
        "192.168.1.20",
        "[::1]",
        "aegis.example",
        "Aegis.Example",
        "second.example"
      })
  void answersUnderItsOwnNames(String name) {
    assertThat(check(name)).isTrue();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "evil.example",
        "localhost.evil.example",
        "evil-localhost",
        "127.0.0.1.evil.example",
        "sub.aegis.example",
        "[evil.example]",
        ""
      })
  void refusesOtherNames(String name) {
    assertThatThrownBy(() -> check(name))
        .isInstanceOf(ApiException.class)
        .hasMessageContaining("ALLOWED_HOSTS");
  }

  @ParameterizedTest
  @ValueSource(strings = {"http://aegis.example", "aegis.example:8080", "*"})
  void refusesToStartWithAnythingButNames(String setting) {
    assertThatThrownBy(() -> new HostCheck(List.of(setting)))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("ALLOWED_HOSTS");
  }

  @Test
  void needsNoMoreNames() {
    assertThat(new HostCheck(List.of()).preHandle(from("localhost"), null, null)).isTrue();
  }

  private static boolean check(String name) {
    return new HostCheck(List.of("aegis.example", " second.example", ""))
        .preHandle(from(name), new MockHttpServletResponse(), new Object());
  }

  private static MockHttpServletRequest from(String name) {
    var request = new MockHttpServletRequest("GET", "/api/v1/agents");
    request.setServerName(name);
    return request;
  }
}
