package io.github.ki1ian.aegis.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class RateLimitTest {

  private static final Instant START = Instant.parse("2026-12-27T10:00:00Z");

  private final Clock clock = mock(Clock.class);
  private RateLimit limit;

  @BeforeEach
  void tenPerSecond() {
    after(0);
    limit = new RateLimit(10, clock);
  }

  @Test
  void allowsAShortBurst() {
    assertThat(allowedOutOf(50)).isEqualTo(20);
  }

  @Test
  void thenAllowsTheSteadyNumber() {
    allowedOutOf(50);

    after(1000);
    assertThat(allowedOutOf(50)).isEqualTo(10);
    after(1500);
    assertThat(allowedOutOf(50)).isEqualTo(5);
  }

  @Test
  void aQuietHourDoesNotSaveUpMoreThanOneBurst() {
    after(3_600_000);

    assertThat(allowedOutOf(50)).isEqualTo(20);
  }

  @Test
  void keepsWorkingWhenTheClockIsSetBack() {
    allowedOutOf(50);

    after(-60_000);
    assertThat(allowedOutOf(50)).isZero();
    after(-59_000);
    assertThat(allowedOutOf(50)).isEqualTo(10);
  }

  private void after(long millis) {
    when(clock.instant()).thenReturn(START.plusMillis(millis));
  }

  private int allowedOutOf(int requests) {
    int allowed = 0;
    for (int i = 0; i < requests; i++) {
      if (limit.tryAcquire()) {
        allowed++;
      }
    }
    return allowed;
  }
}
