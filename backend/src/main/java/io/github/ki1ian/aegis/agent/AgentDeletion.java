package io.github.ki1ian.aegis.agent;

import io.github.ki1ian.aegis.event.EventStore;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Deletes agents that people no longer want to see, before {@link CleanUp} would do it. */
@Service
class AgentDeletion {

  private final AgentStore agents;
  private final EventStore events;

  AgentDeletion(AgentStore agents, EventStore events) {
    this.agents = agents;
    this.events = events;
  }

  /**
   * Deletes the agent, everyone who worked for it, their events and the names people gave them.
   *
   * <p>An agent that is not offline would be back with its next event, without its past. So it
   * cannot be deleted.
   */
  @Transactional
  void delete(String key) {
    // Until this is done, no event can bring one of them back.
    events.waitForTurn();
    List<Agent> family = agents.findWithSubAgents(key);
    if (family.isEmpty()) {
      throw new UnknownAgentException();
    }
    if (family.stream().anyMatch(agent -> agent.state() != AgentState.OFFLINE)) {
      throw new AgentNotOfflineException();
    }
    List<String> keys = family.stream().map(Agent::key).toList();
    events.deleteOf(keys);
    agents.delete(keys);
  }
}
