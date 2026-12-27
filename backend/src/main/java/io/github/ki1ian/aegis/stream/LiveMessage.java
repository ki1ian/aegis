package io.github.ki1ian.aegis.stream;

import io.github.ki1ian.aegis.agent.AgentView;
import io.github.ki1ian.aegis.event.StoredEvent;
import java.util.List;

/** What a viewer receives. Events are sorted newest first. */
record LiveMessage(List<AgentView> agents, List<StoredEvent> events) {}
