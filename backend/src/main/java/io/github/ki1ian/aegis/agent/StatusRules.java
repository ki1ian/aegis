package io.github.ki1ian.aegis.agent;

import io.github.ki1ian.aegis.event.EventType;
import java.time.Duration;

/**
 * The rules that turn events, and silence, into a state. They only look at what they are given,
 * never at a clock or a database, so every combination is easy to test.
 */
final class StatusRules {

  private StatusRules() {}

  /**
   * @param current the state before the event, or null for an agent seen for the first time
   * @param answersTheWait whether this event can be the answer a waiting agent asked for
   */
  static AgentState next(AgentState current, EventType event, boolean answersTheWait) {
    return switch (event) {
      case AGENT_STARTED, TASK_COMPLETED, TASK_INTERRUPTED -> AgentState.IDLE;
      case TASK_STARTED, TOOL_STARTED, INPUT_RESOLVED -> AgentState.ACTIVE;
      case TOOL_FINISHED ->
          current == AgentState.WAITING && !answersTheWait ? AgentState.WAITING : AgentState.ACTIVE;
      case INPUT_REQUIRED -> AgentState.WAITING;
      case TASK_FAILED -> AgentState.FAULT;
      case AGENT_STOPPED -> AgentState.OFFLINE;
      case AGENT_HEARTBEAT -> afterSignOfLife(current);
    };
  }

  /**
   * @param lastEvent the agent's last event that was more than a heartbeat
   * @param quiet how long ago anything was last heard from the agent
   */
  static AgentState afterSilence(
      AgentState current, EventType lastEvent, Duration quiet, QuietLimits limits) {
    Duration limit =
        switch (current) {
          case ACTIVE ->
              lastEvent == EventType.TOOL_STARTED ? limits.runningTool() : limits.active();
          case IDLE -> limits.idle();
          case LOST_SIGNAL -> limits.lostSignal();
          case WAITING, FAULT -> limits.needsPerson();
          case OFFLINE -> null;
        };
    if (limit == null || quiet.compareTo(limit) < 0) {
      return current;
    }
    return current == AgentState.ACTIVE ? AgentState.LOST_SIGNAL : AgentState.OFFLINE;
  }

  /** "Still here" says nothing new, except about an agent that seemed to be gone. */
  private static AgentState afterSignOfLife(AgentState current) {
    return switch (current) {
      case null -> AgentState.IDLE;
      case OFFLINE -> AgentState.IDLE;
      case LOST_SIGNAL -> AgentState.ACTIVE;
      case ACTIVE, IDLE, WAITING, FAULT -> current;
    };
  }
}
