package io.github.ki1ian.aegis.ingest;

import io.github.ki1ian.aegis.agent.AgentTracker;
import io.github.ki1ian.aegis.event.EventFilter;
import io.github.ki1ian.aegis.event.EventHistory;
import io.github.ki1ian.aegis.event.EventRequest;
import io.github.ki1ian.aegis.event.EventStore;
import io.github.ki1ian.aegis.event.EventType;
import io.github.ki1ian.aegis.event.InvalidEventException;
import io.github.ki1ian.aegis.event.PayloadField;
import io.github.ki1ian.aegis.event.StoredEvent;
import java.time.Clock;
import java.time.Instant;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Checks an incoming event, saves what may be stored, and updates the agent it is about. */
@Service
public class EventService {

  static final int SCHEMA_VERSION = 1;

  private final EventStore events;
  private final EventHistory history;
  private final AgentTracker agents;
  private final Clock clock;

  EventService(EventStore events, EventHistory history, AgentTracker agents, Clock clock) {
    this.events = events;
    this.history = history;
    this.agents = agents;
    this.clock = clock;
  }

  /**
   * The event and the agent's new state are saved together or, if anything fails, not at all.
   *
   * @return true if the event is new, false if an event with this id was already stored
   */
  @Transactional
  public boolean receive(EventRequest event) {
    if (event.schemaVersion() != SCHEMA_VERSION) {
      throw new InvalidEventException("schema_version", "must be " + SCHEMA_VERSION);
    }
    // Guards against broken clocks, and against dates the database cannot store.
    int year = event.occurredAt().getYear();
    if (year < 2000 || year > 2999) {
      throw new InvalidEventException("occurred_at", "must be between the years 2000 and 2999");
    }
    EventType type =
        EventType.fromWireName(event.type())
            .orElseThrow(
                () -> new InvalidEventException("type", "must be one of: " + allTypeNames()));

    Map<String, Object> payload = allowedPayload(type, event.payload());

    events.waitForTurn();
    Instant receivedAt = clock.instant();
    if (type == EventType.TOOL_FINISHED) {
      addDurationIfMissing(payload, event.agent().key(), receivedAt);
    }
    if (!events.save(event, type, payload, receivedAt)) {
      return false;
    }
    agents.apply(event, type, payload, receivedAt);
    return true;
  }

  /** Copies only the details this type may carry. Everything else is left behind. */
  private static Map<String, Object> allowedPayload(EventType type, Map<String, Object> payload) {
    Map<String, Object> allowed = new LinkedHashMap<>();
    if (payload == null) {
      return allowed;
    }
    for (PayloadField field : type.payloadFields()) {
      Object value = payload.get(field.wireName());
      if (value == null) {
        continue;
      }
      if (!field.accepts(value)) {
        throw new InvalidEventException("payload." + field.wireName(), field.rule());
      }
      allowed.put(field.wireName(), value);
    }
    return allowed;
  }

  private void addDurationIfMissing(Map<String, Object> payload, String agentKey, Instant end) {
    String duration = PayloadField.DURATION_MS.wireName();
    if (payload.containsKey(duration)) {
      return;
    }
    List<StoredEvent> latest =
        history.find(
            new EventFilter(agentKey, List.of(), List.of(), null, null),
            null,
            ToolTimes.EVENTS_TO_LOOK_AT);
    ToolTimes.measure(latest, payload.get(PayloadField.TOOL.wireName()), end)
        .ifPresent(milliseconds -> payload.put(duration, milliseconds));
  }

  private static String allTypeNames() {
    return Arrays.stream(EventType.values())
        .map(EventType::wireName)
        .collect(Collectors.joining(", "));
  }
}
