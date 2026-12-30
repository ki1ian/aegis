package io.github.ki1ian.aegis.agent;

import io.github.ki1ian.aegis.event.EventType;
import java.time.Instant;

/**
 * One agent as the dashboard shows it.
 *
 * @param stateSince when the agent entered its current state
 * @param lastEventAt when anything was last heard from it, heartbeats included
 * @param lastEventType the last event that was more than a heartbeat
 * @param waitingTool the tool a waiting agent asked about, or null
 */
public record Agent(
    String key,
    String source,
    String name,
    String squad,
    String role,
    String parentKey,
    AgentState state,
    Instant stateSince,
    Instant firstSeenAt,
    Instant lastEventAt,
    EventType lastEventType,
    String waitingTool) {

  /** It said that it ended. An agent that only went silent is offline too, but not closed. */
  boolean isClosed() {
    return state == AgentState.OFFLINE && lastEventType == EventType.AGENT_STOPPED;
  }

  /** The same agent after something other than its own event changed its state. */
  Agent movedTo(AgentState newState, Instant now) {
    return new Agent(
        key,
        source,
        name,
        squad,
        role,
        parentKey,
        newState,
        now,
        firstSeenAt,
        lastEventAt,
        lastEventType,
        null);
  }
}
