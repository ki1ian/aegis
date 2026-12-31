package io.github.ki1ian.aegis.agent;

import io.github.ki1ian.aegis.event.EventRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** What the dashboard asks about agents. */
@RestController
@RequestMapping("/api/v1/agents")
class AgentController {

  private final AgentDirectory agents;
  private final AgentDeletion deletion;

  AgentController(AgentDirectory agents, AgentDeletion deletion) {
    this.agents = agents;
    this.deletion = deletion;
  }

  @Operation(tags = "Agents", summary = "List all agents with their current state")
  @GetMapping
  AgentList all() {
    return new AgentList(agents.findAll());
  }

  @Operation(tags = "Agents", summary = "Read one agent")
  @ApiResponse(responseCode = "200", description = "The agent")
  @ApiResponse(responseCode = "404", description = "There is no agent with this key")
  @GetMapping("/{key}")
  AgentView one(@PathVariable String key) {
    return agents.find(key).orElseThrow(UnknownAgentException::new);
  }

  @Operation(
      tags = "Agents",
      summary = "Delete an agent for good",
      description =
          "Also deletes its sub-agents, all their events and the names given to them. This cannot"
              + " be undone. If the agent reports again later, it starts as a new one.")
  @ApiResponse(responseCode = "204", description = "Deleted")
  @ApiResponse(responseCode = "404", description = "There is no agent with this key")
  @ApiResponse(responseCode = "409", description = "It or one of its sub-agents is not offline")
  @DeleteMapping("/{key}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete(@PathVariable String key) {
    deletion.delete(key);
  }

  @Operation(
      tags = "Agents",
      summary = "Give an agent a name",
      description = "The name stays when the agent's tool sends another one.")
  @ApiResponse(responseCode = "200", description = "The renamed agent")
  @ApiResponse(responseCode = "404", description = "There is no agent with this key")
  @ApiResponse(
      responseCode = "400",
      description = "The name is empty, too long or has control characters")
  @PutMapping("/{key}/name")
  AgentView rename(@PathVariable String key, @Valid @RequestBody NewName newName) {
    one(key); // Refuses a key that no agent has.
    agents.rename(key, newName.name().strip());
    return one(key);
  }

  @Operation(tags = "Agents", summary = "Go back to the agent's own name")
  @ApiResponse(responseCode = "200", description = "The agent, under its own name")
  @ApiResponse(responseCode = "404", description = "There is no agent with this key")
  @DeleteMapping("/{key}/name")
  AgentView forgetChosenName(@PathVariable String key) {
    agents.forgetChosenName(key);
    return one(key);
  }

  /** The list is wrapped in an object, so that more can be added next to it later. */
  record AgentList(List<AgentView> agents) {}

  record NewName(
      @Schema(example = "Reviewer")
          @NotNull
          @Size(max = 100)
          @Pattern(regexp = EventRequest.TEXT, message = EventRequest.TEXT_RULE)
          String name) {}
}
