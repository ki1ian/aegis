package io.github.ki1ian.aegis.agent;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import org.junit.jupiter.api.Test;

class CleanUpLimitTest {

  /** A typing mistake, such as 30m instead of 30d, would delete almost everything. */
  @Test
  void refusesToKeepEventsForLessThanADay() {
    assertThatThrownBy(() -> new CleanUp(null, null, Clock.systemUTC(), Duration.ofMinutes(30)))
        .hasMessageContaining("KEEP_EVENTS");
  }
}
