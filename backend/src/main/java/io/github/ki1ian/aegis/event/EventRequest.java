package io.github.ki1ian.aegis.event;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;
import tools.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import tools.jackson.databind.annotation.JsonNaming;

/**
 * An event as a sender writes it. JSON fields that are not listed here are ignored.
 *
 * <p>The annotations check each field on its own. {@link EventService} checks the rest.
 */
@Schema(
    example =
        """
        {
          "schema_version": 1,
          "event_id": "0f8e2c1a-5b7d-4c3e-9a21-7d4e5f6a8b90",
          "occurred_at": "2026-12-27T21:00:41Z",
          "source": "example",
          "agent": {
            "key": "example:3f2a9c1e",
            "name": "KESTREL",
            "squad": "aegis"
          },
          "type": "input.required",
          "payload": { "kind": "approval", "tool": "Bash" }
        }
        """)
@JsonNaming(SnakeCaseStrategy.class)
public record EventRequest(
    @NotNull Integer schemaVersion,
    @NotNull UUID eventId,
    @NotNull OffsetDateTime occurredAt,
    @NotNull @Size(max = 50) @Pattern(regexp = TEXT, message = TEXT_RULE) String source,
    @NotNull @Valid Agent agent,
    @NotNull String type,
    @Schema(description = "Extra details. Each type allows only some, see docs/EVENTS.md.")
        Map<String, Object> payload) {

  /** At least one visible character and no control characters, such as line breaks. */
  public static final String TEXT = "\\P{Cntrl}*[^\\s\\p{Cntrl}]\\P{Cntrl}*";

  public static final String TEXT_RULE = "must not be blank or contain control characters";

  @JsonNaming(SnakeCaseStrategy.class)
  public record Agent(
      @NotNull @Size(max = 200) @Pattern(regexp = TEXT, message = TEXT_RULE) String key,
      @Size(max = 100) @Pattern(regexp = TEXT, message = TEXT_RULE) String name,
      @Size(max = 100) @Pattern(regexp = TEXT, message = TEXT_RULE) String squad,
      @Size(max = 100) @Pattern(regexp = TEXT, message = TEXT_RULE) String role,
      @Size(max = 200) @Pattern(regexp = TEXT, message = TEXT_RULE) String parentKey) {}
}
