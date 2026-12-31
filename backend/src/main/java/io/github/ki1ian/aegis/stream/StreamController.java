package io.github.ki1ian.aegis.stream;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** Keeps the dashboard up to date without it having to ask again and again. */
@RestController
class StreamController {

  private final LiveStream stream;

  StreamController(LiveStream stream) {
    this.stream = stream;
  }

  @Operation(
      tags = "Live",
      summary = "Follow all changes as they happen",
      description =
          "Server-Sent Events. The first message is named snapshot and holds all agents and the"
              + " newest events. Messages named update follow, with only the agents that changed and"
              + " the events that are new. After a reconnect, start over from the new snapshot.")
  @ApiResponse(
      responseCode = "200",
      description = "A connection that stays open",
      content =
          @Content(
              mediaType = MediaType.TEXT_EVENT_STREAM_VALUE,
              schema = @Schema(implementation = LiveMessage.class)))
  @ApiResponse(responseCode = "503", description = "Too many pages follow the stream already")
  @GetMapping(path = "/api/v1/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
  SseEmitter follow() {
    Viewer viewer = new Viewer();
    stream.add(viewer);
    return viewer.connection();
  }
}
