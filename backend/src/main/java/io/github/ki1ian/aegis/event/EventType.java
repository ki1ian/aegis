package io.github.ki1ian.aegis.event;

import static io.github.ki1ian.aegis.event.PayloadField.DURATION_MS;
import static io.github.ki1ian.aegis.event.PayloadField.KIND;
import static io.github.ki1ian.aegis.event.PayloadField.OUTCOME;
import static io.github.ki1ian.aegis.event.PayloadField.REASON;
import static io.github.ki1ian.aegis.event.PayloadField.TOOL;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

/** Everything an agent can report, and which extra details each report may carry. */
public enum EventType {
  AGENT_STARTED("agent.started"),
  AGENT_HEARTBEAT("agent.heartbeat"),
  AGENT_STOPPED("agent.stopped", REASON),
  TASK_STARTED("task.started"),
  TASK_COMPLETED("task.completed"),
  TASK_FAILED("task.failed", REASON),
  TASK_INTERRUPTED("task.interrupted", REASON),
  TOOL_STARTED("tool.started", TOOL),
  TOOL_FINISHED("tool.finished", TOOL, OUTCOME, DURATION_MS),
  INPUT_REQUIRED("input.required", KIND, TOOL),
  INPUT_RESOLVED("input.resolved");

  private final String wireName;
  private final List<PayloadField> payloadFields;

  EventType(String wireName, PayloadField... payloadFields) {
    this.wireName = wireName;
    this.payloadFields = List.of(payloadFields);
  }

  /** The name used in JSON and in the database, such as {@code task.started}. */
  public String wireName() {
    return wireName;
  }

  public List<PayloadField> payloadFields() {
    return payloadFields;
  }

  public static Optional<EventType> fromWireName(String name) {
    return Arrays.stream(values()).filter(type -> type.wireName.equals(name)).findFirst();
  }
}
