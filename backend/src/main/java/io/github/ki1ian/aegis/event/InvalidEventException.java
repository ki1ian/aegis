package io.github.ki1ian.aegis.event;

/** An event that is readable but breaks one of the format's rules. */
public class InvalidEventException extends RuntimeException {

  private final String field;

  public InvalidEventException(String field, String message) {
    super(message);
    this.field = field;
  }

  /** The JSON field at fault, such as {@code payload.outcome}. */
  public String field() {
    return field;
  }
}
