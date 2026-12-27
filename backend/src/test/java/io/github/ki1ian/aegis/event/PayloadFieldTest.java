package io.github.ki1ian.aegis.event;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class PayloadFieldTest {

  @ParameterizedTest
  @MethodSource
  void accepts(PayloadField field, Object value) {
    assertThat(field.accepts(value)).isTrue();
  }

  static Stream<Arguments> accepts() {
    return Stream.of(
        Arguments.of(PayloadField.TOOL, "Bash"),
        Arguments.of(PayloadField.TOOL, "x".repeat(100)),
        Arguments.of(PayloadField.OUTCOME, "ok"),
        Arguments.of(PayloadField.OUTCOME, "error"),
        Arguments.of(PayloadField.DURATION_MS, 0),
        Arguments.of(PayloadField.DURATION_MS, 5_000_000_000L),
        Arguments.of(PayloadField.KIND, "approval"),
        Arguments.of(PayloadField.KIND, "question"),
        Arguments.of(PayloadField.REASON, "rate_limit"));
  }

  @ParameterizedTest
  @MethodSource
  void refuses(PayloadField field, Object value) {
    assertThat(field.accepts(value)).isFalse();
  }

  static Stream<Arguments> refuses() {
    return Stream.of(
        Arguments.of(PayloadField.TOOL, ""),
        Arguments.of(PayloadField.TOOL, "x".repeat(101)),
        Arguments.of(PayloadField.TOOL, "line\nbreak"),
        Arguments.of(PayloadField.TOOL, Map.of("command", "ls")),
        Arguments.of(PayloadField.OUTCOME, "maybe"),
        Arguments.of(PayloadField.DURATION_MS, -1),
        Arguments.of(PayloadField.DURATION_MS, 1.5),
        Arguments.of(PayloadField.DURATION_MS, "12"),
        Arguments.of(PayloadField.KIND, List.of("approval")),
        Arguments.of(PayloadField.REASON, "please fix my code"),
        Arguments.of(PayloadField.REASON, "x".repeat(101)));
  }
}
