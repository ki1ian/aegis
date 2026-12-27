package io.github.ki1ian.aegis.event;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class EventTypeTest {

  /** Senders rely on these names. Changing or removing one is a breaking change. */
  @Test
  void versionOneHasExactlyTheseTypes() {
    assertThat(Arrays.stream(EventType.values()).map(EventType::wireName))
        .containsExactlyInAnyOrder(
            "agent.started",
            "agent.heartbeat",
            "agent.stopped",
            "task.started",
            "task.completed",
            "task.failed",
            "task.interrupted",
            "tool.started",
            "tool.finished",
            "input.required",
            "input.resolved");
  }

  @ParameterizedTest
  @EnumSource
  void everyTypeIsFoundByItsName(EventType type) {
    assertThat(EventType.fromWireName(type.wireName())).contains(type);
  }

  @Test
  void anUnknownNameFindsNothing() {
    assertThat(EventType.fromWireName("task.finished")).isEmpty();
  }
}
