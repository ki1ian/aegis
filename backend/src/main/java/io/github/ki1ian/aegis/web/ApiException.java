package io.github.ki1ian.aegis.web;

import org.springframework.http.HttpStatus;

/** A refused request, with a stable code for programs and a message for people. */
class ApiException extends RuntimeException {

  private final HttpStatus status;
  private final String code;

  ApiException(HttpStatus status, String code, String message) {
    super(message);
    this.status = status;
    this.code = code;
  }

  HttpStatus status() {
    return status;
  }

  String code() {
    return code;
  }
}
