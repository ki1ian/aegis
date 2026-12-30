package io.github.ki1ian.aegis.agent;

import java.util.Set;

/**
 * Names for sub-agents that do not bring their own, such as "Explore 2". Most of them work for a
 * few seconds and never return, so their role says more than a callsign, and callsigns stay free
 * for the sessions.
 */
final class SubAgentNames {

  private static final String WITHOUT_ROLE = "Sub-agent";

  private SubAgentNames() {}

  /**
   * @param role the kind of sub-agent, or null
   * @param siblings the names of all sub-agents of the same parent, also of those that are offline
   */
  static String pick(String role, Set<String> siblings) {
    String word = role != null ? role : WITHOUT_ROLE;
    for (int number = 1; ; number++) {
      String name = word + " " + number;
      if (!siblings.contains(name)) {
        return name;
      }
    }
  }
}
