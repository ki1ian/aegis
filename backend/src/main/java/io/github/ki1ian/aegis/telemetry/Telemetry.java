package io.github.ki1ian.aegis.telemetry;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import tools.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import tools.jackson.databind.annotation.JsonNaming;

/** How busy the agents are. */
@JsonNaming(SnakeCaseStrategy.class)
record Telemetry(
    @Schema(description = "How many minutes these numbers look back") int windowMinutes,
    Fleet fleet,
    @Schema(
            description =
                "Only the agents that reported something or were active in these minutes. All"
                    + " others were quiet.")
        List<AgentNumbers> agents) {

  private static final String EVENTS_PER_MINUTE = "Events in the last 60 seconds";
  private static final String TOOL_TIME =
      "Typical (median) time a tool ran, or null if no tool reported its time";

  /** All agents together. */
  @JsonNaming(SnakeCaseStrategy.class)
  record Fleet(
      @Schema(description = EVENTS_PER_MINUTE) int eventsPerMinute,
      @Schema(description = "Events in each minute, oldest first. The last is the current rate.")
          List<Integer> eventsByMinute,
      @Schema(
              types = {"integer", "null"},
              description = TOOL_TIME)
          Long toolTimeMs,
      @Schema(description = "Tools that ended in an error") int toolErrors) {}

  @JsonNaming(SnakeCaseStrategy.class)
  record AgentNumbers(
      String key,
      @Schema(description = EVENTS_PER_MINUTE) int eventsPerMinute,
      @Schema(
              types = {"integer", "null"},
              description = TOOL_TIME)
          Long toolTimeMs,
      @Schema(
              description =
                  "Share of the time in which the agent was active. After a restart of the server,"
                      + " only the time since then may be known.")
          int loadPercent) {}
}
