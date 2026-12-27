package io.github.ki1ian.aegis.agent;

import io.swagger.v3.oas.annotations.media.Schema;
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
public record AgentView(
    String key,
    String name,
    boolean renamed,
    String source,
    @Schema(types = {"string", "null"}) String squad,
    @Schema(types = {"string", "null"}) String role,
    @Schema(types = {"string", "null"}) String parentKey,
    String state,
    Instant stateSince,
    Instant firstSeenAt,
    Instant lastEventAt,
    String lastEventType,
    @Schema(types = {"string", "null"}) String waitingTool) {}
