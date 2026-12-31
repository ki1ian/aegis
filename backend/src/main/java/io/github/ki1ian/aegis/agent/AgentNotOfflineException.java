package io.github.ki1ian.aegis.agent;

/** Someone wants to delete an agent that is still there, or that others still work for. */
public class AgentNotOfflineException extends RuntimeException {

  AgentNotOfflineException() {
    super("Only an agent that is offline, together with all its sub-agents, can be deleted.");
  }
}
