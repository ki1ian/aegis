package io.github.ki1ian.aegis.event;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/** Checks an incoming event, removes what may not be stored, and saves it. */
@Service
public class EventService {

  static final int SCHEMA_VERSION = 1;

  private final EventStore store;

  EventService(EventStore store) {
    this.store = store;
  }

  /**
   * @return true if the event is new, false if an event with this id was already stored
   */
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

    return store.save(event, type, allowedPayload(type, event.payload()));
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

  private static String allTypeNames() {
    return Arrays.stream(EventType.values())
        .map(EventType::wireName)
        .collect(Collectors.joining(", "));
  }
}
