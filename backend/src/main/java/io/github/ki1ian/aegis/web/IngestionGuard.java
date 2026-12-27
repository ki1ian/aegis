package io.github.ki1ian.aegis.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/** Turns away senders without the key, and oversized requests, before their body is read. */
@Component
class IngestionGuard implements HandlerInterceptor {

  static final String KEY_HEADER = "X-Aegis-Key";
  static final int MAX_BODY_BYTES = 4096;
  private static final int MIN_KEY_LENGTH = 16;

  private final byte[] apiKey;

  IngestionGuard(@Value("${ingestion.api-key}") String apiKey) {
    if (apiKey.length() < MIN_KEY_LENGTH) {
      throw new IllegalStateException(
          "API_KEY must have at least " + MIN_KEY_LENGTH + " characters. Set it in .env.");
    }
    this.apiKey = apiKey.getBytes(StandardCharsets.UTF_8);
  }

  @Override
  public boolean preHandle(
      HttpServletRequest request, HttpServletResponse response, Object handler) {
    if (!request.getMethod().equals("POST")) {
      return true;
    }
    if (!hasValidKey(request)) {
      throw new ApiException(
          HttpStatus.UNAUTHORIZED,
          "invalid_key",
          "Send the API key in the " + KEY_HEADER + " header.");
    }
    long length = request.getContentLengthLong();
    if (length < 0) {
      throw new ApiException(
          HttpStatus.LENGTH_REQUIRED, "length_required", "Send a Content-Length header.");
    }
    if (length > MAX_BODY_BYTES) {
      throw new ApiException(
          HttpStatus.CONTENT_TOO_LARGE,
          "event_too_large",
          "An event may have at most " + MAX_BODY_BYTES + " bytes.");
    }
    return true;
  }

  private boolean hasValidKey(HttpServletRequest request) {
    String sent = request.getHeader(KEY_HEADER);
    // isEqual takes the same time wherever the first difference is, so timing reveals nothing.
    return sent != null && MessageDigest.isEqual(sent.getBytes(StandardCharsets.UTF_8), apiKey);
  }
}
