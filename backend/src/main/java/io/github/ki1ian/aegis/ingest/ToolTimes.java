package io.github.ki1ian.aegis.ingest;

import io.github.ki1ian.aegis.event.EventType;
import io.github.ki1ian.aegis.event.PayloadField;
import io.github.ki1ian.aegis.event.StoredEvent;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.OptionalLong;

/**
 * Works out how long a tool took when the sender does not say so, from the time between its start
 * and its end.
 *
 * <p>An event does not tell which start belongs to which end. When there is more than one
 * candidate, there is no answer, because a missing time is better than a wrong one. A start that
 * never got an end only stands in the way of the same tool started right after it.
 */
final class ToolTimes {

  /** An agent rarely starts more tools than this side by side. */
  static final int EVENTS_TO_LOOK_AT = 50;

  private ToolTimes() {}

  /**
   * Looks back to the tools that the agent started last, side by side or just one.
   *
   * @param newestFirst the agent's latest events, without the end of this tool
   * @return the time in milliseconds, or nothing if this tool was started twice there, has ended
   *     already, or if the agent waited for a person in between
   */
  static OptionalLong measure(List<StoredEvent> newestFirst, Object tool, Instant end) {
    Instant start = null;
    boolean amongTheStarts = false;
    for (StoredEvent event : newestFirst) {
      if (saysNothingAboutTools(event)) {
        continue;
      }
      boolean isStart = event.type().equals(EventType.TOOL_STARTED.wireName());
      boolean isSameTool =
          tool != null && tool.equals(event.payload().get(PayloadField.TOOL.wireName()));
      if (isStart) {
        amongTheStarts = true;
        if (isSameTool && start != null) {
          return OptionalLong.empty();
        }
        start = isSameTool ? event.receivedAt() : start;
      } else if (amongTheStarts) {
        break;
      } else if (isSameTool || !event.type().equals(EventType.TOOL_FINISHED.wireName())) {
        return OptionalLong.empty();
      }
    }
    return start == null
        ? OptionalLong.empty()
        : OptionalLong.of(Math.max(0, Duration.between(start, end).toMillis()));
  }

  /** Signs of life, and what the server noticed itself, such as an agent going silent. */
  private static boolean saysNothingAboutTools(StoredEvent event) {
    return event.type().equals(EventType.AGENT_HEARTBEAT.wireName())
        || EventType.fromWireName(event.type()).isEmpty();
  }
}
