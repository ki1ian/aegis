package io.github.ki1ian.aegis.agent;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

class CallsignsTest {

  @Test
  void theSameKeyGetsTheSameName() {
    assertThat(Callsigns.pick("test:1", Set.of())).isEqualTo(Callsigns.pick("test:1", Set.of()));
  }

  @Test
  void namesStayUniqueEvenWhenTheWordsRunOut() {
    Set<String> taken = new HashSet<>();
    for (int i = 0; i < 1000; i++) {
      assertThat(taken.add(Callsigns.pick("test:" + i, taken))).isTrue();
    }
  }
}
