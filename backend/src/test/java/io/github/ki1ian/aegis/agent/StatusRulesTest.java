package io.github.ki1ian.aegis.agent;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.ki1ian.aegis.event.EventType;
import java.time.Duration;
import java.util.Arrays;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.MethodSource;

class StatusRulesTest {

  private static final QuietLimits LIMITS =
      new QuietLimits(
          Duration.ofMinutes(5),
          Duration.ofMinutes(15),
          Duration.ofMinutes(30),
          Duration.ofHours(2),
          Duration.ofHours(12));

  /**
   * Every event in every state. Read a row as: when this event arrives, an agent in the state at
   * the top of the column moves to the state in the cell. "new" is an agent never seen before.
   */
  private static final String ALL_TRANSITIONS =
      """
      event            | new     | active  | idle    | waiting | fault   | lost_signal | offline
      agent.started    | idle    | idle    | idle    | idle    | idle    | idle        | idle
      agent.heartbeat  | idle    | active  | idle    | waiting | fault   | active      | idle
      agent.stopped    | offline | offline | offline | offline | offline | offline     | offline
      task.started     | active  | active  | active  | active  | active  | active      | active
      task.completed   | idle    | idle    | idle    | idle    | idle    | idle        | idle
      task.failed      | fault   | fault   | fault   | fault   | fault   | fault       | fault
      task.interrupted | idle    | idle    | idle    | idle    | idle    | idle        | idle
      tool.started     | active  | active  | active  | active  | active  | active      | active
      tool.finished    | active  | active  | active  | active  | active  | active      | active
      input.required   | waiting | waiting | waiting | waiting | waiting | waiting     | waiting
      input.resolved   | active  | active  | active  | active  | active  | active      | active
      """;

  @ParameterizedTest(name = "{0} while {1} leads to {2}")
  @MethodSource
  void everyTransition(EventType event, String current, String expected) {
    AgentState before = current.equals("new") ? null : AgentState.fromWireName(current);

    assertThat(StatusRules.next(before, event, true).wireName()).isEqualTo(expected);
  }

  static Stream<Arguments> everyTransition() {
    String[][] table =
        ALL_TRANSITIONS
            .lines()
            .map(line -> line.trim().split("\\s*\\|\\s*"))
            .toArray(String[][]::new);
    return Arrays.stream(table)
        .skip(1)
        .flatMap(row ->
            Stream.iterate(1, column -> column < row.length, column -> column + 1)
                .map(column ->
                    Arguments.of(
                        EventType.fromWireName(row[0]).orElseThrow(),
                        table[0][column],
                        row[column])));
  }

  @Test
  void theTableCoversEveryEventAndState() {
    assertThat(everyTransition())
        .hasSize(EventType.values().length * (AgentState.values().length + 1));
  }

  @Test
  void aDifferentToolFinishingLeavesTheAgentWaiting() {
    assertThat(StatusRules.next(AgentState.WAITING, EventType.TOOL_FINISHED, false))
        .isEqualTo(AgentState.WAITING);
  }

  /** One second before the limit nothing happens. At the limit the state changes. */
  @ParameterizedTest(name = "{0} after {1} becomes {3} when quiet for {2}")
  @CsvSource({
    "active,      task.started,   PT5M,  lost_signal",
    "active,      tool.finished,  PT5M,  lost_signal",
    "active,      tool.started,   PT15M, lost_signal",
    "idle,        task.completed, PT30M, offline",
    "lost_signal, task.started,   PT2H,  offline",
    "lost_signal, tool.started,   PT2H,  offline",
    "waiting,     input.required, PT12H, offline",
    "fault,       task.failed,    PT12H, offline",
  })
  void silenceChangesTheStateAtTheLimit(
      String current, String lastEvent, Duration limit, String expected) {
    AgentState before = AgentState.fromWireName(current);
    EventType event = EventType.fromWireName(lastEvent).orElseThrow();

    assertThat(StatusRules.afterSilence(before, event, limit.minusSeconds(1), LIMITS))
        .isEqualTo(before);
    assertThat(StatusRules.afterSilence(before, event, limit, LIMITS).wireName())
        .isEqualTo(expected);
  }

  @Test
  void anOfflineAgentStaysOffline() {
    var years = Duration.ofDays(1000);

    assertThat(StatusRules.afterSilence(AgentState.OFFLINE, EventType.AGENT_STOPPED, years, LIMITS))
        .isEqualTo(AgentState.OFFLINE);
  }

  @ParameterizedTest
  @EnumSource
  void everyStateIsFoundByItsName(AgentState state) {
    assertThat(AgentState.fromWireName(state.wireName())).isEqualTo(state);
  }
}
