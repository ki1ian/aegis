package io.github.ki1ian.aegis.ingest;

import io.github.ki1ian.aegis.event.EventRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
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
  @Operation(
      tags = "Events",
      summary = "Send one event",
      description = "Safe to repeat: an event_id is stored once.",
      security = @SecurityRequirement(name = "ingestionKey"))
  @ApiResponse(responseCode = "201", description = "Stored")
  @ApiResponse(responseCode = "200", description = "Already stored before, nothing changed")
  @ApiResponse(responseCode = "400", description = "The event breaks a rule")
  @ApiResponse(responseCode = "401", description = "The key is missing or wrong")
  @ApiResponse(responseCode = "411", description = "The Content-Length header is missing")
  @ApiResponse(responseCode = "413", description = "The event is larger than 4096 bytes")
  @ApiResponse(responseCode = "429", description = "Too many events, send it again after a second")
  @PostMapping("/api/v1/events")
  ResponseEntity<Receipt> receive(@Valid @RequestBody EventRequest event) {
    return events.receive(event)
        ? ResponseEntity.status(HttpStatus.CREATED).body(new Receipt("stored"))
        : ResponseEntity.ok(new Receipt("duplicate"));
  }

  record Receipt(String status) {}
}
