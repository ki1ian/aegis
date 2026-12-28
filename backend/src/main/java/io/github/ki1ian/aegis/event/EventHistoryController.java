package io.github.ki1ian.aegis.event;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import tools.jackson.databind.annotation.JsonNaming;

/** Hands out the event log in pages. */
@RestController
class EventHistoryController {

  private final EventHistory history;

  EventHistoryController(EventHistory history) {
    this.history = history;
  }

  /**
   * Pages are asked for by "older than this event", not by page number. New events keep arriving at
   * the top, and with page numbers every one of them would push an event onto the next page, where
   * the reader sees it twice.
   */
  @Operation(
      tags = "Events",
      summary = "Read the event log, newest first",
      description = "All filters are optional. An event has to pass every one that is used.")
  @ApiResponse(responseCode = "200", description = "One page")
  @ApiResponse(responseCode = "400", description = "A parameter is out of range")
  @GetMapping("/api/v1/events")
  Page page(
      @Parameter(description = "Only events of the agent with this key")
          @RequestParam(required = false)
          String agent,
      @Parameter(
              description = "Only events of this type, such as task.failed. Can be repeated",
              example = "task.failed")
          @RequestParam(required = false)
          @Size(max = 50)
          List<String> type,
      @Parameter(
              description =
                  "Only events that contain every one of these words in the agent's name, squad or"
                      + " key, the tool, the outcome or the reason")
          @RequestParam(required = false)
          @Size(max = 100)
          String text,
      @Parameter(description = "Only events that arrived at this time or later")
          @RequestParam(required = false)
          Instant from,
      @Parameter(description = "Only events that arrived before this time")
          @RequestParam(required = false)
          Instant to,
      @Parameter(
              description = "The next_before of the previous page. Leave out for the newest events")
          @RequestParam(required = false)
          Long before,
      @RequestParam(defaultValue = "50") @Min(1) @Max(200) int limit) {
    // One more than asked for, to find out whether there is another page.
    EventFilter filter =
        new EventFilter(agent, type == null ? List.of() : type, wordsOf(text), from, to);
    List<StoredEvent> found = history.find(filter, before, limit + 1);
    if (found.size() <= limit) {
      return new Page(found, null);
    }
    List<StoredEvent> page = found.subList(0, limit);
    return new Page(page, page.getLast().id());
  }

  private static List<String> wordsOf(String text) {
    return text == null || text.isBlank() ? List.of() : List.of(text.strip().split("\\s+"));
  }

  /**
   * @param nextBefore what to send as {@code before} for the next page, or null on the last page
   */
  @JsonNaming(SnakeCaseStrategy.class)
  record Page(List<StoredEvent> events, @Schema(types = {"integer", "null"}) Long nextBefore) {}
}
