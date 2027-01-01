package io.github.ki1ian.aegis.agent;

import java.util.List;

/** Published after agents were deleted, so that listeners can drop them. */
public record AgentsDeleted(List<String> keys) {}
