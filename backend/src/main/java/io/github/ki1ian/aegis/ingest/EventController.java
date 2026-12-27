package io.github.ki1ian.aegis.ingest;

import io.github.ki1ian.aegis.event.EventRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** The door events come in through. */
@RestController
class EventController {

  private final EventService events;

  EventController(EventService events) {
    this.events = events;
  }

  /** Answers 201 for a new event and 200 for a repeated one, so a sender can safely retry. */
  @PostMapping("/api/v1/events")
  ResponseEntity<Receipt> receive(@Valid @RequestBody EventRequest event) {
    return events.receive(event)
        ? ResponseEntity.status(HttpStatus.CREATED).body(new Receipt("stored"))
        : ResponseEntity.ok(new Receipt("duplicate"));
  }

  record Receipt(String status) {}
}
