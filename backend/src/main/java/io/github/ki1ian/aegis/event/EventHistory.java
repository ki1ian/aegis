package io.github.ki1ian.aegis.event;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

/** Reads the event log, newest first. */
@Repository
public class EventHistory {

  /** The agent as it is called today, because that is the name people see. */
  private static final String JOIN_AGENTS =
      """
      LEFT JOIN agents a USING (agent_key)
      LEFT JOIN agent_names chosen USING (agent_key)
      """;

  private static final String SEARCHED_TEXT =
      """
      concat_ws(' ', coalesce(chosen.name, a.name), a.squad, e.agent_key,
                e.payload ->> 'tool', e.payload ->> 'reason', e.payload ->> 'outcome')
      """;

  private final JdbcClient jdbc;
  private final ObjectMapper json;

  EventHistory(JdbcClient jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  /**
   * @param before only events older than the one with this id, or null to start at the newest
   */
  public List<StoredEvent> find(EventFilter filter, Long before, int limit) {
    List<String> conditions = new ArrayList<>(List.of("true"));
    Map<String, Object> values = new HashMap<>(Map.of("limit", limit));
    if (before != null) {
      conditions.add("e.id < :before");
      values.put("before", before);
    }
    if (filter.agentKey() != null) {
      conditions.add("e.agent_key = :agentKey");
      values.put("agentKey", filter.agentKey());
    }
    if (!filter.types().isEmpty()) {
      conditions.add("e.type IN (:types)");
      values.put("types", filter.types());
    }
    if (filter.from() != null) {
      conditions.add("e.received_at >= :from");
      values.put("from", filter.from().atOffset(ZoneOffset.UTC));
    }
    if (filter.to() != null) {
      conditions.add("e.received_at < :to");
      values.put("to", filter.to().atOffset(ZoneOffset.UTC));
    }
    for (String word : filter.words()) {
      String name = "word" + values.size();
      conditions.add(SEARCHED_TEXT + " ILIKE :" + name);
      values.put(name, "%" + word.replaceAll("[\\\\%_]", "\\\\$0") + "%");
    }
    return jdbc.sql(
            "SELECT e.* FROM events e "
                + (filter.words().isEmpty() ? "" : JOIN_AGENTS)
                + "WHERE "
                + String.join(" AND ", conditions)
                + " ORDER BY e.id DESC LIMIT :limit")
        .params(values)
        .query(this::toEvent)
        .list();
  }

  /** The events that are newer than the one with this id, but at most the newest few. */
  public List<StoredEvent> findAfter(long id, int limit) {
    return jdbc.sql("SELECT * FROM events WHERE id > ? ORDER BY id DESC LIMIT ?")
        .params(id, limit)
        .query(this::toEvent)
        .list();
  }

  /** The id of the newest event, or 0 if there is none. */
  public long newestId() {
    return jdbc.sql("SELECT coalesce(max(id), 0) FROM events").query(Long.class).single();
  }

  private StoredEvent toEvent(ResultSet row, int rowNumber) throws SQLException {
    return new StoredEvent(
        row.getLong("id"),
        row.getObject("event_id", UUID.class),
        row.getObject("occurred_at", OffsetDateTime.class).toInstant(),
        row.getObject("received_at", OffsetDateTime.class).toInstant(),
        row.getString("source"),
        row.getString("agent_key"),
        row.getString("type"),
        json.readValue(row.getString("payload"), new TypeReference<>() {}));
  }
}
