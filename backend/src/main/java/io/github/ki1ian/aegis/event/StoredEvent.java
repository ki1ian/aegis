package io.github.ki1ian.aegis.event;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import tools.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import tools.jackson.databind.annotation.JsonNaming;

/** An event as the API shows it. */
@JsonNaming(SnakeCaseStrategy.class)
public record StoredEvent(
    long id,
    UUID eventId,
    Instant occurredAt,
    Instant receivedAt,
    String source,
    String agentKey,
    String type,
    Map<String, Object> payload) {}
