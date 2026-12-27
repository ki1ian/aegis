package io.github.ki1ian.aegis.agent;

import java.time.Instant;
import tools.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import tools.jackson.databind.annotation.JsonNaming;

/**
 * An agent as the API shows it.
 *
 * @param name the name a person chose, or else the agent's own
 * @param renamed whether a person chose the name
 */
@JsonNaming(SnakeCaseStrategy.class)
record AgentView(
    String key,
    String name,
    boolean renamed,
    String source,
    String squad,
    String role,
    String parentKey,
    String state,
    Instant stateSince,
    Instant firstSeenAt,
    Instant lastEventAt,
    String lastEventType,
    String waitingTool) {}
