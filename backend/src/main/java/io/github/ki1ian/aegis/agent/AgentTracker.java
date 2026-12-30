package io.github.ki1ian.aegis.agent;

import io.github.ki1ian.aegis.event.EventRequest;
import io.github.ki1ian.aegis.event.EventStore;
import io.github.ki1ian.aegis.event.EventType;
import java.time.Instant;
import java.util.Map;
import org.springframework.stereotype.Service;

/** Keeps the {@code agents} table in step with the events that arrive. */
@Service
public class AgentTracker {

  private final AgentStore agents;
  private final EventStore events;

  AgentTracker(AgentStore agents, EventStore events) {
    this.agents = agents;
    this.events = events;
  }

  /** Updates the agent the event is about, creating it if this is its first event. */
  public void apply(
      EventRequest event, EventType type, Map<String, Object> payload, Instant receivedAt) {
    Agent before = agents.find(event.agent().key()).orElse(null);
    Agent after =
        before == null
            ? firstSeen(event, type, payload, receivedAt)
            : updated(before, event, type, payload, receivedAt);
    agents.save(after);
    if (after.isClosed()) {
      closeSubAgents(after.key(), receivedAt);
    }

    // A parent can be silent for a long time while its sub-agents do the work. After it was closed,
    // though, only its own events can bring it back.
    String parentKey = after.parentKey();
    if (parentKey != null && !parentKey.equals(after.key())) {
      agents
          .find(parentKey)
          .filter(parent -> !parent.isClosed())
          .ifPresent(parent -> agents.save(stillAlive(parent, receivedAt)));
    }
  }

  /**
   * Sub-agents end together with the agent they work for, and nobody reports it. If one goes on
   * after all, its next event brings it back.
   */
  private void closeSubAgents(String parentKey, Instant now) {
    for (Agent subAgent : agents.findSubAgentsNotOffline(parentKey)) {
      agents.save(subAgent.movedTo(AgentState.OFFLINE, now));
      events.saveSystemEvent(
          "system.offline", subAgent.key(), Map.of("reason", "parent_stopped"), now);
      closeSubAgents(subAgent.key(), now);
    }
  }

  private Agent firstSeen(
      EventRequest event, EventType type, Map<String, Object> payload, Instant now) {
    EventRequest.Agent sent = event.agent();
    return new Agent(
        sent.key(),
        event.source(),
        sent.name() != null ? sent.name() : nameFor(sent),
        sent.squad(),
        sent.role(),
        sent.parentKey(),
        StatusRules.next(null, type, true),
        now,
        now,
        now,
        type,
        type == EventType.INPUT_REQUIRED ? toolIn(payload) : null);
  }

  private String nameFor(EventRequest.Agent agent) {
    return agent.parentKey() != null
        ? SubAgentNames.pick(agent.role(), agents.namesOfSubAgents(agent.parentKey()))
        : Callsigns.pick(agent.key(), agents.namesInUse(), agents.namesOffline());
  }

  private static Agent updated(
      Agent agent, EventRequest event, EventType type, Map<String, Object> payload, Instant now) {
    AgentState state =
        StatusRules.next(agent.state(), type, answersTheWait(agent.waitingTool(), toolIn(payload)));
    String waitingTool = type == EventType.INPUT_REQUIRED ? toolIn(payload) : agent.waitingTool();
    EventRequest.Agent sent = event.agent();
    return new Agent(
        agent.key(),
        event.source(),
        // Senders may leave these out after the first event, so silence means "no change".
        latest(sent.name(), agent.name()),
        latest(sent.squad(), agent.squad()),
        latest(sent.role(), agent.role()),
        latest(sent.parentKey(), agent.parentKey()),
        state,
        state == agent.state() ? agent.stateSince() : now,
        agent.firstSeenAt(),
        now,
        type == EventType.AGENT_HEARTBEAT ? agent.lastEventType() : type,
        state == AgentState.WAITING ? waitingTool : null);
  }

  /** The same as a heartbeat from the agent itself. */
  private static Agent stillAlive(Agent agent, Instant now) {
    AgentState state = StatusRules.next(agent.state(), EventType.AGENT_HEARTBEAT, false);
    return new Agent(
        agent.key(),
        agent.source(),
        agent.name(),
        agent.squad(),
        agent.role(),
        agent.parentKey(),
        state,
        state == agent.state() ? agent.stateSince() : now,
        agent.firstSeenAt(),
        now,
        agent.lastEventType(),
        agent.waitingTool());
  }

  /** Only a finished tool that is known to be a different one leaves the question open. */
  private static boolean answersTheWait(String waitingTool, String finishedTool) {
    return waitingTool == null || finishedTool == null || waitingTool.equals(finishedTool);
  }

  private static String toolIn(Map<String, Object> payload) {
    return (String) payload.get("tool");
  }

  private static String latest(String sent, String known) {
    return sent != null ? sent : known;
  }
}
