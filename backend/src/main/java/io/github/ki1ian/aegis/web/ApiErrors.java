package io.github.ki1ian.aegis.web;

import io.github.ki1ian.aegis.agent.AgentNotOfflineException;
import io.github.ki1ian.aegis.agent.UnknownAgentException;
import io.github.ki1ian.aegis.event.InvalidEventException;
import io.github.ki1ian.aegis.stream.TooManyViewersException;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DatabindException;

/**
 * Gives every refusal the same JSON shape ("problem details", RFC 9457). The refusals below also
 * carry a {@code code} that programs can rely on, and for a bad event the fields at fault.
 */
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {

  record FieldProblem(String field, String message) {}

  @ExceptionHandler
  ProblemDetail refused(ApiException e) {
    return problem(e.status(), e.code(), e.getMessage());
  }

  @ExceptionHandler
  ProblemDetail unknownAgent(UnknownAgentException e) {
    return problem(HttpStatus.NOT_FOUND, "unknown_agent", e.getMessage());
  }

  @ExceptionHandler
  ProblemDetail agentNotOffline(AgentNotOfflineException e) {
    return problem(HttpStatus.CONFLICT, "agent_not_offline", e.getMessage());
  }

  @ExceptionHandler
  ProblemDetail tooManyViewers(TooManyViewersException e) {
    return problem(HttpStatus.SERVICE_UNAVAILABLE, "too_many_viewers", e.getMessage());
  }

  @ExceptionHandler
  ProblemDetail brokenRule(InvalidEventException e) {
    return invalidEvent(List.of(new FieldProblem(e.field(), e.getMessage())));
  }

  /** One or more fields failed the checks written on {@code EventRequest}. */
  @Override
  protected ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException e,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    List<FieldProblem> problems =
        e.getBindingResult().getFieldErrors().stream()
            .map(error -> new FieldProblem(jsonName(error), error.getDefaultMessage()))
            .toList();
    return ResponseEntity.badRequest().body(invalidEvent(problems));
  }

  /** The body is not JSON, or a field holds the wrong kind of value. */
  @Override
  protected ResponseEntity<Object> handleHttpMessageNotReadable(
      HttpMessageNotReadableException e,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    if (e.getCause() instanceof DatabindException cause && !cause.getPath().isEmpty()) {
      String field =
          cause.getPath().stream()
              .map(JacksonException.Reference::getPropertyName)
              .collect(Collectors.joining("."));
      return ResponseEntity.badRequest()
          .body(invalidEvent(List.of(new FieldProblem(field, "has the wrong format"))));
    }
    return ResponseEntity.badRequest()
        .body(problem(HttpStatus.BAD_REQUEST, "invalid_json", "The body must be one JSON object."));
  }

  private static ProblemDetail invalidEvent(List<FieldProblem> problems) {
    ProblemDetail detail =
        problem(HttpStatus.BAD_REQUEST, "invalid_event", "The event breaks the format's rules.");
    detail.setProperty("errors", problems);
    return detail;
  }

  private static ProblemDetail problem(HttpStatus status, String code, String message) {
    ProblemDetail detail = ProblemDetail.forStatusAndDetail(status, message);
    detail.setProperty("code", code);
    return detail;
  }

  /** Java says {@code agent.parentKey} where the JSON says {@code agent.parent_key}. */
  private static String jsonName(FieldError error) {
    return error.getField().replaceAll("([A-Z])", "_$1").toLowerCase();
  }
}
