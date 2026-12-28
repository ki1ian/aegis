package io.github.ki1ian.aegis.telemetry;

import io.swagger.v3.oas.annotations.Operation;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Numbers for the charts and columns of the dashboard. */
@RestController
class TelemetryController {

  private final TelemetryService telemetry;

  TelemetryController(TelemetryService telemetry) {
    this.telemetry = telemetry;
  }

  @Operation(
      tags = "Telemetry",
      summary = "Read how busy the agents are",
      description = "Numbers about the last 15 minutes, for all agents together and for each one.")
  @GetMapping("/api/v1/telemetry")
  Telemetry current() {
    return telemetry.current();
  }
}
