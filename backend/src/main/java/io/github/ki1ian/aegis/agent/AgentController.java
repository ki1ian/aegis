package io.github.ki1ian.aegis.agent;

import io.github.ki1ian.aegis.event.EventRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** What the dashboard asks about agents. */
@RestController
@RequestMapping("/api/v1/agents")
class AgentController {

  private final AgentDirectory agents;

  AgentController(AgentDirectory agents) {
    this.agents = agents;
  }

  @GetMapping
  AgentList all() {
    return new AgentList(agents.findAll());
  }

  @GetMapping("/{key}")
  AgentView one(@PathVariable String key) {
    return agents.find(key).orElseThrow(UnknownAgentException::new);
  }

  @PutMapping("/{key}/name")
  AgentView rename(@PathVariable String key, @Valid @RequestBody NewName newName) {
    one(key); // Refuses a key that no agent has.
    agents.rename(key, newName.name().strip());
    return one(key);
  }

  @DeleteMapping("/{key}/name")
  AgentView forgetChosenName(@PathVariable String key) {
    agents.forgetChosenName(key);
    return one(key);
  }

  /** The list is wrapped in an object, so that more can be added next to it later. */
  record AgentList(List<AgentView> agents) {}

  record NewName(
      @NotNull
          @Size(max = 100)
          @Pattern(regexp = EventRequest.TEXT, message = EventRequest.TEXT_RULE)
          String name) {}
}
