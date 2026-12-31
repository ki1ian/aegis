package io.github.ki1ian.aegis.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.net.InetAddress;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Answers only under names that belong to this server.
 *
 * <p>A website can let its own domain point at the visitor's computer (DNS rebinding). For the
 * browser, Aegis would then be a part of that website, which could read everything. But the browser
 * still says which name it asked for, and that is the website's. An IP address is always fine,
 * because this attack needs a name.
 */
@Component
class HostCheck implements HandlerInterceptor {

  private final Set<String> names;

  HostCheck(@Value("${allowed-hosts}") List<String> moreNames) {
    names =
        Stream.concat(Stream.of("localhost"), moreNames.stream())
            .map(name -> name.strip().toLowerCase(Locale.ROOT))
            .filter(name -> !name.isEmpty())
            .collect(Collectors.toUnmodifiableSet());
    if (names.stream().anyMatch(name -> !name.matches("[a-z0-9._-]+"))) {
      throw new IllegalStateException(
          "ALLOWED_HOSTS takes names without http:// and port, separated by commas."
              + " Correct it in .env.");
    }
  }

  @Override
  public boolean preHandle(
      HttpServletRequest request, HttpServletResponse response, Object handler) {
    String name = request.getServerName();
    if (!names.contains(name.toLowerCase(Locale.ROOT)) && !isIpAddress(name)) {
      throw new ApiException(
          HttpStatus.FORBIDDEN,
          "unknown_host",
          "This server does not go by the name " + name + ". ALLOWED_HOSTS in .env can add it.");
    }
    return true;
  }

  /** Never looks a name up, so it cannot be slowed down or misled by one. */
  private static boolean isIpAddress(String name) {
    try {
      InetAddress.ofLiteral(name.replaceAll("^\\[(.*)]$", "$1"));
      return true;
    } catch (IllegalArgumentException e) {
      return false;
    }
  }
}
