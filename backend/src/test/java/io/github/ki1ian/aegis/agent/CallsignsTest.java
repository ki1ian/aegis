package io.github.ki1ian.aegis.agent;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class CallsignsTest {

  @Test
  void theSameKeyGetsTheSameName() {
    assertThat(pick("test:1", Set.of())).isEqualTo(pick("test:1", Set.of()));
  }

  @Test
  void namesStayUniqueEvenWhenTheWordsRunOut() {
    Set<String> taken = new HashSet<>();
    for (int i = 0; i < 1000; i++) {
      assertThat(taken.add(pick("test:" + i, taken))).isTrue();
    }
  }

  @Test
  void aClosedSessionKeepsItsNameWhileOthersAreFree() {
    String name = pick("test:1", Set.of());

    assertThat(Callsigns.pick("test:1", Set.of(), List.of(name))).isNotEqualTo(name);
  }

  @Test
  void whenNoWordIsNewTheLongestOfflineOneIsUsedAgain() {
    Set<String> all = new HashSet<>();
    for (int i = 0; i < 50; i++) {
      all.add(pick("test:" + i, all));
    }
    all.removeAll(Set.of("KITE", "HERON", "RAVEN"));

    // A chosen name is not one of the words, and RAVEN is on the board a second time.
    List<String> offline = List.of("Reviewer", "RAVEN", "KITE", "HERON");
    all.add("RAVEN");
    assertThat(Callsigns.pick("test:1", all, offline)).isEqualTo("KITE");
  }

  private static String pick(String key, Set<String> inUse) {
    return Callsigns.pick(key, inUse, List.of());
  }
}
