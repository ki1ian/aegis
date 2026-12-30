package io.github.ki1ian.aegis.agent;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Set;
import org.junit.jupiter.api.Test;

class SubAgentNamesTest {

  @Test
  void countsEachRole() {
    assertThat(SubAgentNames.pick("Explore", Set.of())).isEqualTo("Explore 1");
    assertThat(SubAgentNames.pick("Explore", Set.of("Explore 1", "Plan 1"))).isEqualTo("Explore 2");
    assertThat(SubAgentNames.pick("Plan", Set.of("Explore 1"))).isEqualTo("Plan 1");
  }

  @Test
  void copesWithoutARole() {
    assertThat(SubAgentNames.pick(null, Set.of("Explore 1"))).isEqualTo("Sub-agent 1");
  }
}
