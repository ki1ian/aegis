package io.github.ki1ian.aegis.agent;

import java.util.List;
import java.util.Set;

/** Names for sessions that do not bring their own. */
final class Callsigns {

  private static final List<String> WORDS =
      List.of(
          "AVOCET",
          "BITTERN",
          "BUNTING",
          "BUZZARD",
          "CONDOR",
          "CORMORANT",
          "CRANE",
          "CURLEW",
          "DIPPER",
          "DUNLIN",
          "EGRET",
          "FALCON",
          "FINCH",
          "FULMAR",
          "GANNET",
          "GODWIT",
          "GOSHAWK",
          "GREBE",
          "HARRIER",
          "HERON",
          "HOBBY",
          "IBIS",
          "JACKDAW",
          "KESTREL",
          "KITE",
          "LAPWING",
          "LINNET",
          "MAGPIE",
          "MARTIN",
          "MERLIN",
          "NIGHTJAR",
          "ORIOLE",
          "OSPREY",
          "PETREL",
          "PIPIT",
          "PLOVER",
          "PUFFIN",
          "RAVEN",
          "REDSTART",
          "ROOK",
          "SANDPIPER",
          "SHRIKE",
          "SISKIN",
          "SKYLARK",
          "STARLING",
          "STORK",
          "SWIFT",
          "TERN",
          "WAGTAIL",
          "WHIMBREL");

  private Callsigns() {}

  /**
   * Picks a name that no agent on the board has. A name that nobody had yet comes first, then the
   * one whose agent has been offline the longest, because a closed session can be resumed. When
   * every word is on the board, a number is added.
   *
   * <p>The choice starts from the agent's key instead of chance, so the same events lead to the
   * same names.
   *
   * @param inUse the names of agents that are not offline
   * @param offline the names of the others, the longest offline first
   */
  static String pick(String agentKey, Set<String> inUse, List<String> offline) {
    int start = Math.floorMod(agentKey.hashCode(), WORDS.size());
    for (int i = 0; i < WORDS.size(); i++) {
      String word = WORDS.get((start + i) % WORDS.size());
      if (!inUse.contains(word) && !offline.contains(word)) {
        return word;
      }
    }
    for (String name : offline) {
      if (WORDS.contains(name) && !inUse.contains(name)) {
        return name;
      }
    }
    for (int round = 2; ; round++) {
      for (int i = 0; i < WORDS.size(); i++) {
        String name = WORDS.get((start + i) % WORDS.size()) + "-" + round;
        if (!inUse.contains(name)) {
          return name;
        }
      }
    }
  }
}
