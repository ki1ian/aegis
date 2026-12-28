package io.github.ki1ian.aegis.telemetry;

import io.github.ki1ian.aegis.telemetry.EventStatistics.Summary;
import io.github.ki1ian.aegis.telemetry.Telemetry.AgentNumbers;
import io.github.ki1ian.aegis.telemetry.Telemetry.Fleet;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/** Works out how busy the agents are, together and each. */
@Service
class TelemetryService {

  static final Duration WINDOW = Duration.ofMinutes(15);

  private final EventStatistics events;
  private final ActivityLog activity;
  private final Clock clock;

  TelemetryService(EventStatistics events, ActivityLog activity, Clock clock) {
    this.events = events;
    this.activity = activity;
    this.clock = clock;
  }

  Telemetry current() {
    Instant now = clock.instant();
    int minutes = (int) WINDOW.toMinutes();
    Map<String, Integer> loads = activity.loads(now.minus(WINDOW), now);

    Fleet fleet = null;
    List<AgentNumbers> agents = new ArrayList<>();
    for (Summary summary : events.summaries(now, minutes)) {
      if (summary.agentKey() == null) {
        fleet = fleet(summary, events.eventsByMinute(now, minutes));
      } else {
        Integer load = loads.remove(summary.agentKey());
        agents.add(
            new AgentNumbers(
                summary.agentKey(),
                summary.eventsLastMinute(),
                summary.toolTimeMs(),
                load == null ? 0 : load));
      }
    }
    // These were active without reporting anything, such as during one long tool.
    loads.forEach((key, load) -> agents.add(new AgentNumbers(key, 0, null, load)));
    return new Telemetry(minutes, fleet, agents);
  }

  private static Fleet fleet(Summary all, List<Integer> eventsByMinute) {
    // The rate is taken from the list, so that it always equals the end of the drawn line.
    return new Fleet(eventsByMinute.getLast(), eventsByMinute, all.toolTimeMs(), all.toolErrors());
  }
}
