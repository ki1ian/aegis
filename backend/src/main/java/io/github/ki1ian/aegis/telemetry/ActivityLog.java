package io.github.ki1ian.aegis.telemetry;

import io.github.ki1ian.aegis.agent.AgentDirectory;
import io.github.ki1ian.aegis.agent.AgentSaved;
import io.github.ki1ian.aegis.agent.AgentState;
import io.github.ki1ian.aegis.agent.AgentView;
import io.github.ki1ian.aegis.agent.AgentsDeleted;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Remembers when each agent started and stopped being active, to tell how busy it was.
 *
 * <p>This is only kept in memory, because it matters for minutes. After a restart, the server knows
 * how long each agent has been in its current state, but not what came before.
 */
@Component
class ActivityLog {

  private final AgentDirectory agents;
  private final Map<String, Timeline> timelines = new HashMap<>();

  ActivityLog(AgentDirectory agents) {
    this.agents = agents;
  }

  @EventListener(ApplicationReadyEvent.class)
  synchronized void start() {
    for (AgentView agent : agents.findAll()) {
      Timeline timeline = timelineOf(agent.key());
      timeline.add(agent.stateSince(), isActive(agent.state()));
      if (agent.stateSince().isAfter(agent.firstSeenAt())) {
        timeline.knownSince = agent.stateSince();
      }
    }
  }

  /** Waits for the commit, because before that the change may be undone. */
  @TransactionalEventListener(fallbackExecution = true)
  synchronized void remember(AgentSaved agent) {
    timelineOf(agent.key()).add(agent.since(), agent.state() == AgentState.ACTIVE);
  }

  /** They must not appear in the numbers of the last minutes either. */
  @TransactionalEventListener(fallbackExecution = true)
  synchronized void forget(AgentsDeleted deleted) {
    timelines.keySet().removeAll(deleted.keys());
  }

  /**
   * The share of the time between start and end in which each agent was active, in percent. An
   * agent that is missing was not active at all.
   */
  synchronized Map<String, Integer> loads(Instant start, Instant end) {
    timelines.values().removeIf(timeline -> timeline.isOver(start));
    Map<String, Integer> loads = new HashMap<>();
    timelines.forEach((key, timeline) -> loads.put(key, timeline.load(start, end)));
    return loads;
  }

  private Timeline timelineOf(String key) {
    return timelines.computeIfAbsent(key, unused -> new Timeline());
  }

  private static boolean isActive(String state) {
    return state.equals(AgentState.ACTIVE.wireName());
  }

  private static class Timeline {

    /** From each of these moments on, the agent was active (true) or not (false). */
    private final TreeMap<Instant, Boolean> changes = new TreeMap<>();

    /** What happened before this is unknown. By default, the agent was not there yet. */
    private Instant knownSince = Instant.MIN;

    void add(Instant since, boolean active) {
      changes.put(since, active);
      // Without this, the list would grow as long as nobody looks at the numbers.
      Instant neededFrom = changes.floorKey(since.minus(TelemetryService.WINDOW));
      if (neededFrom != null) {
        changes.headMap(neededFrom).clear();
      }
    }

    /** Whether the agent has not been active since the start, and is not now. */
    boolean isOver(Instant start) {
      return !knownSince.isAfter(start)
          && !changes.lastEntry().getKey().isAfter(start)
          && !changes.lastEntry().getValue();
    }

    int load(Instant start, Instant end) {
      Instant from = knownSince.isAfter(start) ? knownSince : start;
      if (!from.isBefore(end)) {
        return 0;
      }
      Duration active = Duration.ZERO;
      Instant activeSince = null;
      for (var change : changes.headMap(end).entrySet()) {
        Instant at = change.getKey().isAfter(from) ? change.getKey() : from;
        if (activeSince != null) {
          active = active.plus(Duration.between(activeSince, at));
        }
        activeSince = change.getValue() ? at : null;
      }
      if (activeSince != null) {
        active = active.plus(Duration.between(activeSince, end));
      }
      return (int) Math.round(100.0 * active.toMillis() / Duration.between(from, end).toMillis());
    }
  }
}
