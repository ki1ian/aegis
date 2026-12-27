package io.github.ki1ian.aegis.agent;

import java.util.List;
import java.util.Set;

/** Names for agents that do not bring their own. */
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
   * Picks a name that is not in {@code taken}. The choice starts from the agent's key instead of
   * chance, so the same events lead to the same names. When every word is taken, a number is added.
   */
  static String pick(String agentKey, Set<String> taken) {
    int start = Math.floorMod(agentKey.hashCode(), WORDS.size());
    for (int round = 1; ; round++) {
      for (int i = 0; i < WORDS.size(); i++) {
        String word = WORDS.get((start + i) % WORDS.size());
        String name = round == 1 ? word : word + "-" + round;
        if (!taken.contains(name)) {
          return name;
        }
      }
    }
  }
}
