package io.github.ki1ian.aegis.agent;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Looks agents up for people, and remembers the names people give them. */
@Repository
public class AgentDirectory {

  private static final String SELECT_AGENTS =
      """
      SELECT a.*, chosen.name AS chosen_name
      FROM agents a LEFT JOIN agent_names chosen ON chosen.agent_key = a.agent_key
      """;

  private final JdbcClient jdbc;
  private final ApplicationEventPublisher publisher;

  AgentDirectory(JdbcClient jdbc, ApplicationEventPublisher publisher) {
    this.jdbc = jdbc;
    this.publisher = publisher;
  }

  public List<AgentView> findAll() {
    return jdbc.sql(SELECT_AGENTS + "ORDER BY a.first_seen_at, a.agent_key")
        .query(AgentDirectory::toView)
        .list();
  }

  public List<AgentView> findAll(Set<String> keys) {
    return jdbc.sql(SELECT_AGENTS + "WHERE a.agent_key IN (:keys)")
        .param("keys", keys)
        .query(AgentDirectory::toView)
        .list();
  }

  Optional<AgentView> find(String key) {
    return jdbc.sql(SELECT_AGENTS + "WHERE a.agent_key = ?")
        .param(key)
        .query(AgentDirectory::toView)
        .optional();
  }

  void rename(String key, String name) {
    jdbc.sql(
            """
            INSERT INTO agent_names (agent_key, name) VALUES (?, ?)
            ON CONFLICT (agent_key) DO UPDATE SET name = excluded.name
            """)
        .params(key, name)
        .update();
    publisher.publishEvent(new AgentChanged(key));
  }

  /** Goes back to the agent's own name. */
  void forgetChosenName(String key) {
    jdbc.sql("DELETE FROM agent_names WHERE agent_key = ?").param(key).update();
    publisher.publishEvent(new AgentChanged(key));
  }

  private static AgentView toView(ResultSet row, int rowNumber) throws SQLException {
    String chosenName = row.getString("chosen_name");
    return new AgentView(
        row.getString("agent_key"),
        chosenName != null ? chosenName : row.getString("name"),
        chosenName != null,
        row.getString("source"),
        row.getString("squad"),
        row.getString("role"),
        row.getString("parent_key"),
        row.getString("state"),
        instant(row, "state_since"),
        instant(row, "first_seen_at"),
        instant(row, "last_event_at"),
        row.getString("last_event_type"),
        row.getString("waiting_tool"));
  }

  private static Instant instant(ResultSet row, String column) throws SQLException {
    return row.getObject(column, OffsetDateTime.class).toInstant();
  }
}
