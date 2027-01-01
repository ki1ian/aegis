package io.github.ki1ian.aegis.agent;

import java.time.Instant;

/**
 * Published with every event, so the state is often the same as before.
 *
 * @param since when the agent entered this state
 */
public record AgentSaved(String key, AgentState state, Instant since) {}
