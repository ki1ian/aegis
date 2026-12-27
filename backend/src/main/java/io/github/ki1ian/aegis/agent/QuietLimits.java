package io.github.ki1ian.aegis.agent;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * How long an agent may be silent before its state changes, counted from its last event. The values
 * are in {@code application.properties}.
 *
 * @param active for a working agent, before it counts as lost
 * @param runningTool the same, while a tool runs, because one command can take many minutes
 * @param idle for an idle agent, before it counts as offline
 * @param lostSignal for a lost agent, before it counts as offline
 * @param needsPerson for a waiting or failed agent, before it counts as offline
 */
@ConfigurationProperties("quiet-limits")
record QuietLimits(
    Duration active,
    Duration runningTool,
    Duration idle,
    Duration lostSignal,
    Duration needsPerson) {}
