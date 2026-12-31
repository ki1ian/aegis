package io.github.ki1ian.aegis.telemetry;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.github.ki1ian.aegis.agent.AgentDirectory;
import io.github.ki1ian.aegis.agent.AgentSaved;
import io.github.ki1ian.aegis.agent.AgentState;
import io.github.ki1ian.aegis.agent.AgentView;
import io.github.ki1ian.aegis.agent.AgentsDeleted;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** How much of the time between 10:00 and 10:15 an agent was active. */
class ActivityLogTest {

  private final AgentDirectory agents = mock();
  private final ActivityLog log = new ActivityLog(agents);

  @Test
  void addsUpTheTimesInWhichAnAgentWasActive() {
    changed("10:00", AgentState.IDLE);
    changed("10:03", AgentState.ACTIVE);
    changed("10:06", AgentState.WAITING);
    changed("10:09", AgentState.ACTIVE);
    changed("10:12", AgentState.IDLE);

    assertThat(loads()).containsExactly(Map.entry("test:1", 40));
  }

  @Test
  void countsAnAgentThatIsStillActive() {
    changed("10:12", AgentState.ACTIVE);

    assertThat(loads()).containsExactly(Map.entry("test:1", 20));
  }

  @Test
  void doesNotCountTimeBeforeTheStart() {
    changed("09:00", AgentState.ACTIVE);
    changed("10:03", AgentState.IDLE);

    assertThat(loads()).containsExactly(Map.entry("test:1", 20));
  }

  @Test
  void savingTheSameStateAgainChangesNothing() {
    changed("10:12", AgentState.ACTIVE);
    changed("10:12", AgentState.ACTIVE);

    assertThat(loads()).containsExactly(Map.entry("test:1", 20));
  }

  @Test
  void changesMayArriveInTheWrongOrder() {
    changed("10:06", AgentState.IDLE);
    changed("10:03", AgentState.ACTIVE);

    assertThat(loads()).containsExactly(Map.entry("test:1", 20));
  }

  @Test
  void leavesOutAgentsThatWereNotActive() {
    changed("09:00", AgentState.ACTIVE);
    changed("09:59", AgentState.OFFLINE);

    assertThat(loads()).isEmpty();
  }

  @Test
  void forgetsAgentsThatWereDeleted() {
    changed("10:00", AgentState.ACTIVE);
    changed("10:03", AgentState.OFFLINE);

    log.forget(new AgentsDeleted(List.of("test:1")));

    assertThat(loads()).isEmpty();
  }

  @Test
  void afterARestartItKnowsHowLongTheStateHasLasted() {
    when(agents.findAll())
        .thenReturn(
            List.of(
                saved("old", AgentState.ACTIVE, "08:00", "09:00"),
                saved("new", AgentState.ACTIVE, "10:12", "10:12")));

    log.start();

    assertThat(loads()).containsExactlyInAnyOrderEntriesOf(Map.of("old", 100, "new", 20));
  }

  @Test
  void afterARestartItOnlyJudgesTheTimeItKnows() {
    when(agents.findAll()).thenReturn(List.of(saved("test:1", AgentState.IDLE, "08:00", "10:05")));

    log.start();
    changed("10:10", AgentState.ACTIVE);

    assertThat(loads()).containsExactly(Map.entry("test:1", 50));
  }

  private void changed(String time, AgentState state) {
    log.remember(new AgentSaved("test:1", state, at(time)));
  }

  private Map<String, Integer> loads() {
    return log.loads(at("10:00"), at("10:15"));
  }

  private static AgentView saved(String key, AgentState state, String firstSeen, String since) {
    return new AgentView(
        key,
        "KESTREL",
        false,
        "test",
        null,
        null,
        null,
        state.wireName(),
        at(since),
        at(firstSeen),
        at(since),
        "task.started",
        null);
  }

  private static Instant at(String time) {
    return Instant.parse("2030-01-01T" + time + ":00Z");
  }
}
