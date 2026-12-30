package io.github.ki1ian.aegis.agent;

import io.github.ki1ian.aegis.event.EventStore;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Looks for agents that have gone quiet. An agent that crashed cannot report it, so someone has to
 * notice the silence.
 */
@Component
public class SilenceCheck {

  private final AgentStore agents;
  private final EventStore events;
  private final QuietLimits limits;
  private final Clock clock;

  SilenceCheck(AgentStore agents, EventStore events, QuietLimits limits, Clock clock) {
    this.agents = agents;
    this.events = events;
    this.limits = limits;
    this.clock = clock;
  }

  /** Moves each quiet agent at most one step. The next check takes the step after that. */
  @Scheduled(
      initialDelayString = "${silence-check.interval}",
      fixedDelayString = "${silence-check.interval}")
  @Transactional
  public void run() {
    events.waitForTurn();
    Instant now = clock.instant();
    for (Agent agent : agents.findAllNotOffline()) {
      Duration quiet = Duration.between(agent.lastEventAt(), now);
      AgentState state =
          StatusRules.afterSilence(agent.state(), agent.lastEventType(), quiet, limits);
      if (state != agent.state()) {
        agents.save(agent.movedTo(state, now));
        events.saveSystemEvent(systemEventFor(state), agent.key(), Map.of(), now);
      }
    }
  }

  private static String systemEventFor(AgentState state) {
    return state == AgentState.LOST_SIGNAL ? "system.signal_lost" : "system.offline";
  }
}
