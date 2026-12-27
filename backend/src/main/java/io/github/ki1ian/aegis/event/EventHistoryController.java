package io.github.ki1ian.aegis.event;

import io.github.ki1ian.aegis.event.EventHistory.StoredEvent;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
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
  @GetMapping("/api/v1/events")
  Page page(
      @RequestParam(required = false) String agent,
      @RequestParam(required = false) Long before,
      @RequestParam(defaultValue = "50") @Min(1) @Max(200) int limit) {
    // One more than asked for, to find out whether there is another page.
    List<StoredEvent> found = history.find(agent, before, limit + 1);
    if (found.size() <= limit) {
      return new Page(found, null);
    }
    List<StoredEvent> page = found.subList(0, limit);
    return new Page(page, page.getLast().id());
  }

  /**
   * @param nextBefore what to send as {@code before} for the next page, or null on the last page
   */
  @JsonNaming(SnakeCaseStrategy.class)
  record Page(List<StoredEvent> events, Long nextBefore) {}
}
