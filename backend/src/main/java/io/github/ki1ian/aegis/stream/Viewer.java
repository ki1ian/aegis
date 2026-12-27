package io.github.ki1ian.aegis.stream;

import java.io.IOException;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.TimeUnit;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter.SseEventBuilder;

/**
 * One open connection, usually a browser tab. Each has its own queue and its own thread, so a slow
 * one does not hold up the others.
 */
class Viewer {

  private static final int QUEUE_SIZE = 20;
  private static final int SECONDS_BETWEEN_SIGNS_OF_LIFE = 15;

  // Without a timeout: the connection stays open until one side leaves.
  private final SseEmitter connection = new SseEmitter(0L);
  private final BlockingQueue<SseEventBuilder> queue = new ArrayBlockingQueue<>(QUEUE_SIZE);
  private final Thread sender = Thread.ofVirtual().name("viewer").unstarted(this::sendAll);
  private volatile boolean open = true;

  SseEmitter connection() {
    return connection;
  }

  void start() {
    connection.onCompletion(this::close);
    sender.start();
  }

  boolean isOpen() {
    return open;
  }

  /**
   * Queues a message. A viewer that is too far behind is disconnected instead: browsers reconnect
   * by themselves and then start from a fresh snapshot.
   */
  void send(String name, String json) {
    if (!queue.offer(SseEmitter.event().name(name).data(json))) {
      close();
    }
  }

  void close() {
    open = false;
    sender.interrupt();
  }

  private void sendAll() {
    try {
      while (open) {
        SseEventBuilder message = queue.poll(SECONDS_BETWEEN_SIGNS_OF_LIFE, TimeUnit.SECONDS);
        // Writing is the only way to find out that the other side has left.
        connection.send(message != null ? message : SseEmitter.event().comment("still here"));
      }
    } catch (IOException | IllegalStateException | InterruptedException e) {
      // The viewer left or was closed. Both are normal.
    } finally {
      open = false;
      connection.complete();
    }
  }
}
