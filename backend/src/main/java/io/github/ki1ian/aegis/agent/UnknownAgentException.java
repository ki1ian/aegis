package io.github.ki1ian.aegis.agent;

/** Someone asked for an agent that never sent an event. */
public class UnknownAgentException extends RuntimeException {

  UnknownAgentException() {
    super("There is no agent with this key.");
  }
}
