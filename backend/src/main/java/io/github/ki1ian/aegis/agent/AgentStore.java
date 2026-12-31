package io.github.ki1ian.aegis.agent;

import io.github.ki1ian.aegis.event.EventType;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Reads and writes the {@code agents} table. */
@Repository
class AgentStore {

  private final JdbcClient jdbc;
  private final ApplicationEventPublisher publisher;

  AgentStore(JdbcClient jdbc, ApplicationEventPublisher publisher) {
    this.jdbc = jdbc;
    this.publisher = publisher;
  }

  Optional<Agent> find(String key) {
    return jdbc.sql("SELECT * FROM agents WHERE agent_key = ?")
        .param(key)
        .query(AgentStore::toAgent)
        .optional();
  }

  List<Agent> findAllNotOffline() {
    return jdbc.sql("SELECT * FROM agents WHERE state <> 'offline' ORDER BY agent_key")
        .query(AgentStore::toAgent)
        .list();
  }

  List<Agent> findSubAgentsNotOffline(String parentKey) {
    return jdbc.sql(
            "SELECT * FROM agents WHERE parent_key = ? AND state <> 'offline' ORDER BY agent_key")
        .param(parentKey)
        .query(AgentStore::toAgent)
        .list();
  }

  /** The agent with everyone who works for it, and for them. Empty if there is no such agent. */
  List<Agent> findWithSubAgents(String key) {
    // UNION leaves out who is already there, so agents that name each other as parent are no trap.
    return jdbc.sql(
            """
            WITH RECURSIVE family AS (
                SELECT agent_key FROM agents WHERE agent_key = ?
                UNION
                SELECT a.agent_key FROM agents a JOIN family ON a.parent_key = family.agent_key
            )
            SELECT * FROM agents JOIN family USING (agent_key)
            """)
        .param(key)
        .query(AgentStore::toAgent)
        .list();
  }

  /** Names of agents that are not offline, own and chosen ones. */
  Set<String> namesInUse() {
    return jdbc.sql(
            """
            SELECT name FROM agents WHERE state <> 'offline'
            UNION
            SELECT chosen.name FROM agent_names chosen JOIN agents USING (agent_key)
            WHERE state <> 'offline'
            """)
        .query(String.class)
        .set();
  }

  /** Names of agents that are offline, own and chosen ones, the longest offline first. */
  List<String> namesOffline() {
    return jdbc.sql(
            """
            SELECT name FROM (
                SELECT name, state_since FROM agents WHERE state = 'offline'
                UNION ALL
                SELECT chosen.name, state_since
                FROM agent_names chosen JOIN agents USING (agent_key)
                WHERE state = 'offline'
            ) AS names
            GROUP BY name
            ORDER BY max(state_since), name
            """)
        .query(String.class)
        .list();
  }

  /** Own names of all sub-agents of this agent, also of those that are offline. */
  Set<String> namesOfSubAgents(String parentKey) {
    return jdbc.sql("SELECT name FROM agents WHERE parent_key = ?")
        .param(parentKey)
        .query(String.class)
        .set();
  }

  /** Adds the agent, or replaces its row if there is one. */
  void save(Agent agent) {
    jdbc.sql(
            """
            INSERT INTO agents (agent_key, source, name, squad, role, parent_key, state, state_since,
                                first_seen_at, last_event_at, last_event_type, waiting_tool)
            VALUES (:key, :source, :name, :squad, :role, :parentKey, :state, :stateSince,
                    :firstSeenAt, :lastEventAt, :lastEventType, :waitingTool)
            ON CONFLICT (agent_key) DO UPDATE SET
                source = excluded.source,
                name = excluded.name,
                squad = excluded.squad,
                role = excluded.role,
                parent_key = excluded.parent_key,
                state = excluded.state,
                state_since = excluded.state_since,
                last_event_at = excluded.last_event_at,
                last_event_type = excluded.last_event_type,
                waiting_tool = excluded.waiting_tool
            """)
        .param("key", agent.key())
        .param("source", agent.source())
        .param("name", agent.name())
        .param("squad", agent.squad())
        .param("role", agent.role())
        .param("parentKey", agent.parentKey())
        .param("state", agent.state().wireName())
        .param("stateSince", utc(agent.stateSince()))
        .param("firstSeenAt", utc(agent.firstSeenAt()))
        .param("lastEventAt", utc(agent.lastEventAt()))
        .param("lastEventType", agent.lastEventType().wireName())
        .param("waitingTool", agent.waitingTool())
        .update();
    publisher.publishEvent(new AgentChanged(agent.key()));
    publisher.publishEvent(new AgentSaved(agent.key(), agent.state(), agent.stateSince()));
  }

  /**
   * Deletes the agents that are offline and have no events left, with the names people gave them.
   *
   * @return how many agents were deleted
   */
  int deleteOfflineWithoutEvents() {
    List<String> keys =
        jdbc.sql(
                """
                SELECT agent_key FROM agents
                WHERE state = 'offline'
                  AND NOT EXISTS (SELECT 1 FROM events WHERE events.agent_key = agents.agent_key)
                """)
            .query(String.class)
            .list();
    if (!keys.isEmpty()) {
      delete(keys);
    }
    return keys.size();
  }

  /** Deletes these agents with the names people gave them. */
  void delete(List<String> keys) {
    jdbc.sql("DELETE FROM agents WHERE agent_key IN (:keys)").param("keys", keys).update();
    jdbc.sql("DELETE FROM agent_names WHERE agent_key IN (:keys)").param("keys", keys).update();
    publisher.publishEvent(new AgentsDeleted(keys));
  }

  private static Agent toAgent(ResultSet row, int rowNumber) throws SQLException {
    return new Agent(
        row.getString("agent_key"),
        row.getString("source"),
        row.getString("name"),
        row.getString("squad"),
        row.getString("role"),
        row.getString("parent_key"),
        AgentState.fromWireName(row.getString("state")),
        instant(row, "state_since"),
        instant(row, "first_seen_at"),
        instant(row, "last_event_at"),
        EventType.fromWireName(row.getString("last_event_type")).orElseThrow(),
        row.getString("waiting_tool"));
  }

  private static OffsetDateTime utc(Instant instant) {
    return instant.atOffset(ZoneOffset.UTC);
  }

  private static Instant instant(ResultSet row, String column) throws SQLException {
    return row.getObject(column, OffsetDateTime.class).toInstant();
  }
}
