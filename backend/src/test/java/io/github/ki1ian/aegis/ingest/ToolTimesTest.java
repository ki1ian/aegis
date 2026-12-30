package io.github.ki1ian.aegis.ingest;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.ki1ian.aegis.event.StoredEvent;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.OptionalLong;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class ToolTimesTest {

  private static final Instant MIDNIGHT = Instant.parse("2026-12-30T00:00:00Z");

  /**
   * One event per second since midnight, oldest first, then the end of Bash. "+Bash" starts a tool
   * and "-Bash" ends it.
   */
  @ParameterizedTest(name = "{0}: {1}")
  @CsvSource(
      delimiter = '|',
      textBlock =
          """
          one tool                             | task.started +Bash                      | 1000
          only the last use counts             | +Bash -Bash +Bash                      | 1000
          another tool beside it, still going  | +Bash +Read                            | 2000
          another tool beside it, finished     | +Read +Bash -Read                      | 2000
          signs of life in between             | +Bash agent.heartbeat                  | 2000
          the agent seemed lost in between     | +Bash system.signal_lost               | 2000
          an earlier one never got an end      | +Bash task.completed task.started +Bash | 1000
          a different tool never got an end    | +Read task.started +Bash               | 1000
          one before others never got an end   | +Bash +Read -Read +Bash                | 1000
          twice side by side                   | +Bash +Bash                            |
          twice side by side, one finished     | +Bash +Bash -Bash                      |
          already ended                        | +Bash -Bash                            |
          a person was asked                   | +Bash input.required                   |
          the round is over                    | +Bash task.completed                   |
          only another tool was started        | +Read                                  |
          nothing is known                     | task.started                           |
          """)
  void measuresOnlyWhatIsClear(String situation, String events, Long expected) {
    assertThat(measure(events, "Bash"))
        .isEqualTo(expected == null ? OptionalLong.empty() : OptionalLong.of(expected));
  }

  @ParameterizedTest
  @CsvSource({"+Bash", "tool.started"})
  void cannotMeasureAToolWithoutAName(String events) {
    assertThat(measure(events, null)).isEmpty();
  }

  private static OptionalLong measure(String events, String tool) {
    List<StoredEvent> newestFirst = new ArrayList<>();
    for (String event : events.split(" ")) {
      newestFirst.addFirst(event(event, newestFirst.size()));
    }
    return ToolTimes.measure(newestFirst, tool, MIDNIGHT.plusSeconds(newestFirst.size()));
  }

  private static StoredEvent event(String text, int second) {
    String type =
        switch (text.charAt(0)) {
          case '+' -> "tool.started";
          case '-' -> "tool.finished";
          default -> text;
        };
    Map<String, Object> payload = type.equals(text) ? Map.of() : Map.of("tool", text.substring(1));
    Instant wrongTime = Instant.parse("2020-01-01T00:00:00Z");
    return new StoredEvent(
        second, null, wrongTime, MIDNIGHT.plusSeconds(second), "test", "test:1", type, payload);
  }
}
