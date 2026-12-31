package io.github.ki1ian.aegis.stream;

import io.github.ki1ian.aegis.agent.AgentChanged;
import io.github.ki1ian.aegis.agent.AgentDirectory;
import io.github.ki1ian.aegis.agent.AgentsDeleted;
import io.github.ki1ian.aegis.event.EventFilter;
import io.github.ki1ian.aegis.event.EventHistory;
import io.github.ki1ian.aegis.event.StoredEvent;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Queue;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.ObjectMapper;

/**
 * Tells viewers what changes, a few times per second.
 *
 * <p>A viewer first gets a snapshot of everything, then updates. There is no list of missed
 * messages to catch up on: whoever reconnects gets a new snapshot, which is always right.
 */
@Component
class LiveStream {

  /** Limits the size of a message. Older events can be read from the event log. */
  static final int MAX_EVENTS = 100;

  private final AgentDirectory agents;
  private final EventHistory events;
  private final ObjectMapper json;
  private final int maxViewers;

  private final Set<String> changedAgents = ConcurrentHashMap.newKeySet();
  private final Queue<Viewer> newViewers = new ConcurrentLinkedQueue<>();

  // Everyone who is connected, only to count them.
  private final Set<Viewer> connected = new HashSet<>();

  // Only used by publish(), which never runs twice at once.
  private final List<Viewer> viewers = new ArrayList<>();
  private long lastEventId;

  private volatile boolean startOver;
  private volatile boolean stopping;

  LiveStream(
      AgentDirectory agents,
      EventHistory events,
      ObjectMapper json,
      @Value("${live-stream.max-viewers}") int maxViewers) {
    if (maxViewers < 1) {
      throw new IllegalStateException("MAX_VIEWERS must be 1 or more. Set it in .env.");
    }
    this.agents = agents;
    this.events = events;
    this.json = json;
    this.maxViewers = maxViewers;
  }

  void add(Viewer viewer) {
    takePlace(viewer);
    viewer.start();
    newViewers.add(viewer);
    if (stopping) {
      viewer.close();
    }
  }

  /** A page that was closed keeps its place until the next message to it fails. */
  private void takePlace(Viewer viewer) {
    synchronized (connected) {
      connected.removeIf(other -> !other.isOpen());
      if (connected.size() >= maxViewers) {
        throw new TooManyViewersException(maxViewers);
      }
      connected.add(viewer);
    }
  }

  /** Waits for the commit, because before that the change cannot be read, or may be undone. */
  @TransactionalEventListener(fallbackExecution = true)
  void remember(AgentChanged change) {
    changedAgents.add(change.key());
  }

  /** An update can only add and change agents. A new snapshot replaces them all. */
  @TransactionalEventListener(fallbackExecution = true)
  void remember(AgentsDeleted unused) {
    startOver = true;
  }

  /**
   * Sends everything that changed since the last run as one message. An agent that changed ten
   * times in between is sent once, so a flood of events does not become a flood of messages.
   */
  @Scheduled(fixedDelayString = "${live-stream.interval}")
  void publish() {
    try {
      viewers.removeIf(viewer -> !viewer.isOpen());
      if (startOver) {
        startOver = false;
        newViewers.addAll(viewers);
        viewers.clear();
      }
      Set<String> changed = takeChangedAgents();
      if (!viewers.isEmpty() && !changed.isEmpty()) {
        sendUpdate(changed);
      }
      if (!newViewers.isEmpty()) {
        welcomeNewViewers();
      }
    } catch (RuntimeException e) {
      // A message may be missing now. Everyone reconnects and starts from a new snapshot.
      viewers.forEach(Viewer::close);
      throw e;
    }
  }

  private Set<String> takeChangedAgents() {
    Set<String> taken = Set.copyOf(changedAgents);
    changedAgents.removeAll(taken);
    return taken;
  }

  private void sendUpdate(Set<String> changed) {
    List<StoredEvent> newEvents = events.findAfter(lastEventId, MAX_EVENTS);
    if (!newEvents.isEmpty()) {
      lastEventId = newEvents.getFirst().id();
    }
    String update = json.writeValueAsString(new LiveMessage(agents.findAll(changed), newEvents));
    viewers.forEach(viewer -> viewer.send("update", update));
  }

  private void welcomeNewViewers() {
    if (viewers.isEmpty()) {
      lastEventId = events.newestId(); // Nobody was watching, so it was not kept up to date.
    }
    // Events after lastEventId are left out, because the next update brings them.
    String snapshot =
        json.writeValueAsString(
            new LiveMessage(
                agents.findAll(), events.find(EventFilter.NONE, lastEventId + 1, MAX_EVENTS)));
    for (Viewer viewer = newViewers.poll(); viewer != null; viewer = newViewers.poll()) {
      viewer.send("snapshot", snapshot);
      viewers.add(viewer);
    }
  }

  /** Open connections would otherwise keep the server from stopping. */
  @EventListener(ContextClosedEvent.class)
  void stop() {
    stopping = true;
    newViewers.forEach(Viewer::close);
    List.copyOf(viewers).forEach(Viewer::close);
  }
}
