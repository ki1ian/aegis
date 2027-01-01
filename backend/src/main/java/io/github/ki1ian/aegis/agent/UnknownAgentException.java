package io.github.ki1ian.aegis.agent;

public class UnknownAgentException extends RuntimeException {

  UnknownAgentException() {
    super("There is no agent with this key.");
  }
}
