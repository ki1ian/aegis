package io.github.ki1ian.aegis.agent;

import java.util.Locale;

/** What an agent is doing, as far as its events tell. */
public enum AgentState {
  /** Working on a task. */
  ACTIVE,
  /** Open, but without a task. */
  IDLE,
  /** Needs a person. */
  WAITING,
  /** Its last task ended in an error. */
  FAULT,
  /** Went silent in the middle of a task. */
  LOST_SIGNAL,
  /** Closed, or silent for so long that it counts as closed. */
  OFFLINE;

  /** The name used in JSON and in the database, such as {@code lost_signal}. */
  public String wireName() {
    return name().toLowerCase(Locale.ROOT);
  }

  static AgentState fromWireName(String name) {
    return valueOf(name.toUpperCase(Locale.ROOT));
  }
}
