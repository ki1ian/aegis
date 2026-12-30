package io.github.ki1ian.aegis.agent;

import io.github.ki1ian.aegis.event.EventStore;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Deletes old events, and the agents that have none left. Every session is an agent of its own, so
 * both would pile up forever.
 *
 * <p>It runs several times a day instead of at a fixed hour, because a personal computer is often
 * off at night.
 */
@Component
public class CleanUp {

  private static final Logger log = LoggerFactory.getLogger(CleanUp.class);

  private final EventStore events;
  private final AgentStore agents;
  private final Clock clock;
  private final Duration keepEvents;

  CleanUp(
      EventStore events,
      AgentStore agents,
      Clock clock,
      @Value("${clean-up.keep-events}") Duration keepEvents) {
    if (keepEvents.compareTo(Duration.ofDays(1)) < 0) {
      throw new IllegalArgumentException("KEEP_EVENTS must be at least 1d");
    }
    this.events = events;
    this.agents = agents;
    this.clock = clock;
    this.keepEvents = keepEvents;
  }

  @Scheduled(
      initialDelayString = "${clean-up.first-after}",
      fixedDelayString = "${clean-up.interval}")
  @Transactional
  public void run() {
    Instant keepFrom = clock.instant().minus(keepEvents);
    int deletedEvents = events.deleteBefore(keepFrom);
    // Now nothing can bring an agent back while it is being deleted.
    events.waitForTurn();
    int deletedAgents = agents.deleteOfflineWithoutEvents();
    if (deletedEvents > 0 || deletedAgents > 0) {
      log.info("Deleted {} old events and {} old agents", deletedEvents, deletedAgents);
    }
  }
}
