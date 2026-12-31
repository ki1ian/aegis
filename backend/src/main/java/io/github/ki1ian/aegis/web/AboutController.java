package io.github.ki1ian.aegis.web;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** What the page has to know about the server before it offers anything. */
@RestController
class AboutController {

  private final DemoMode demo;

  AboutController(DemoMode demo) {
    this.demo = demo;
  }

  @Operation(tags = "Server", summary = "Ask what kind of server this is")
  @GetMapping("/api/v1/about")
  About about() {
    return new About(demo.isOn());
  }

  record About(
      @Schema(description = "Whether this is a demo with made-up agents, where nothing can change")
          boolean demo) {}
}
