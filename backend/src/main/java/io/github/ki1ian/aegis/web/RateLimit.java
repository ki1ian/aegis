package io.github.ki1ian.aegis.web;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

/**
 * Allows a steady number of requests per second, and short bursts above it.
 *
 * <p>Think of a bucket of permits. Each request takes one, and the bucket is refilled at a steady
 * pace until it is full.
 */
class RateLimit {

  /** A full bucket lasts for this many seconds of the steady number. */
  private static final int BURST_SECONDS = 2;

  private final int perSecond;
  private final Clock clock;
  private double permits;
  private Instant lastRefill;

  RateLimit(int perSecond, Clock clock) {
    this.perSecond = perSecond;
    this.clock = clock;
    this.permits = capacity();
    this.lastRefill = clock.instant();
  }

  synchronized boolean tryAcquire() {
    refill();
    if (permits < 1) {
      return false;
    }
    permits--;
    return true;
  }

  private void refill() {
    Instant now = clock.instant();
    // Not below zero, because the computer's clock can be set back.
    double seconds = Math.max(0, Duration.between(lastRefill, now).toNanos() / 1e9);
    permits = Math.min(capacity(), permits + seconds * perSecond);
    lastRefill = now;
  }

  private int capacity() {
    return perSecond * BURST_SECONDS;
  }
}
