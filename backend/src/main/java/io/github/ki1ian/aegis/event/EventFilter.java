package io.github.ki1ian.aegis.event;

import java.time.Instant;
import java.util.List;

/**
 * Which events someone wants to see. Everything that is null or empty lets all events through.
 *
 * @param words each of them has to appear in what is known about the event, in any order
 * @param from events that arrived at this moment or later
 * @param to events that arrived before this moment
 */
public record EventFilter(
    String agentKey, List<String> types, List<String> words, Instant from, Instant to) {

  public static final EventFilter NONE = new EventFilter(null, List.of(), List.of(), null, null);
}
