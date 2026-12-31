package io.github.ki1ian.aegis.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Makes the server safe to show to everyone: visitors can look at everything and change nothing.
 *
 * <p>Events are still taken, because the made-up agents have to come from somewhere. They need the
 * key as always, which only the simulator next to the server has.
 */
@Component
class DemoMode implements HandlerInterceptor {

  static final String EVENTS = "/api/v1/events";
  private static final Set<String> READING = Set.of("GET", "HEAD", "OPTIONS");

  private final boolean on;

  DemoMode(@Value("${demo}") boolean on) {
    this.on = on;
  }

  boolean isOn() {
    return on;
  }

  @Override
  public boolean preHandle(
      HttpServletRequest request, HttpServletResponse response, Object handler) {
    if (on && !READING.contains(request.getMethod()) && !isEvent(request)) {
      throw new ApiException(
          HttpStatus.FORBIDDEN, "read_only", "This is a demo. Nothing can be changed here.");
    }
    return true;
  }

  /** The one request that has a guard of its own: {@link IngestionGuard}. */
  private static boolean isEvent(HttpServletRequest request) {
    return request.getMethod().equals("POST") && request.getRequestURI().equals(EVENTS);
  }
}
