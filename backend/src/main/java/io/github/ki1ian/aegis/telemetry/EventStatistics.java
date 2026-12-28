package io.github.ki1ian.aegis.telemetry;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Counts what agents reported in the last minutes. */
@Repository
class EventStatistics {

  /** Without what the server noticed itself, such as an agent going silent. */
  private static final String REPORTS =
      """
      FROM events
      WHERE received_at > :end::timestamptz - make_interval(mins => :minutes)
        AND received_at <= :end
        AND type NOT LIKE 'system.%'
      """;

  private final JdbcClient jdbc;

  EventStatistics(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** One summary for each agent that reported something, and one without a key for all together. */
  List<Summary> summaries(Instant end, int minutes) {
    // GROUPING SETS answers "for each agent" and "for all" in one pass over the events.
    return jdbc.sql(
            """
            SELECT agent_key,
                   count(*) FILTER (WHERE received_at > :end::timestamptz - interval '1 minute')
                       AS events_last_minute,
                   percentile_cont(0.5) WITHIN GROUP (ORDER BY (payload ->> 'duration_ms')::bigint)
                       FILTER (WHERE type = 'tool.finished') AS tool_time_ms,
                   count(*) FILTER (WHERE type = 'tool.finished' AND payload ->> 'outcome' = 'error')
                       AS tool_errors
            """
                + REPORTS
                + "GROUP BY GROUPING SETS ((agent_key), ())")
        .param("end", end.atOffset(ZoneOffset.UTC))
        .param("minutes", minutes)
        .query(EventStatistics::toSummary)
        .list();
  }

  /** How many events came in each of the minutes before the end, oldest first. */
  List<Integer> eventsByMinute(Instant end, int minutes) {
    List<Integer> counts = new ArrayList<>(Collections.nCopies(minutes, 0));
    jdbc.sql(
            """
            SELECT floor(extract(epoch FROM :end - received_at) / 60)::int AS minutes_ago,
                   count(*) AS events
            """
                + REPORTS
                + "GROUP BY minutes_ago")
        .param("end", end.atOffset(ZoneOffset.UTC))
        .param("minutes", minutes)
        .query(row -> {
          counts.set(minutes - 1 - row.getInt("minutes_ago"), row.getInt("events"));
        });
    return counts;
  }

  private static Summary toSummary(ResultSet row, int rowNumber) throws SQLException {
    double toolTime = row.getDouble("tool_time_ms");
    Long toolTimeMs = row.wasNull() ? null : Math.round(toolTime);
    return new Summary(
        row.getString("agent_key"),
        row.getInt("events_last_minute"),
        toolTimeMs,
        row.getInt("tool_errors"));
  }

  /**
   * @param toolTimeMs the median, or null if no tool said how long it took
   */
  record Summary(String agentKey, int eventsLastMinute, Long toolTimeMs, int toolErrors) {}
}
