package io.github.ki1ian.aegis.event;

import java.util.Set;
import java.util.function.Predicate;

/**
 * The closed list of extra details an event may carry.
 *
 * <p>This list is what keeps prompts and file contents out of the database: a detail that is not
 * here has nowhere to go.
 */
public enum PayloadField {
  TOOL("tool", "must be text of 1 to 100 characters", PayloadField::isShortText),
  OUTCOME("outcome", "must be ok or error", Set.<Object>of("ok", "error")::contains),
  DURATION_MS("duration_ms", "must be a whole number, 0 or more", PayloadField::isWholeNumber),
  KIND("kind", "must be approval or question", Set.<Object>of("approval", "question")::contains),
  REASON("reason", "must be a code of 1 to 100 characters without spaces", PayloadField::isCode);

  private final String wireName;
  private final String rule;
  private final Predicate<Object> check;

  PayloadField(String wireName, String rule, Predicate<Object> check) {
    this.wireName = wireName;
    this.rule = rule;
    this.check = check;
  }

  public String wireName() {
    return wireName;
  }

  /** What a valid value looks like, worded to follow the field's name in an error message. */
  public String rule() {
    return rule;
  }

  public boolean accepts(Object value) {
    return check.test(value);
  }

  private static boolean isShortText(Object value) {
    return value instanceof String text
        && !text.isBlank()
        && text.length() <= 100
        && text.chars().noneMatch(Character::isISOControl);
  }

  private static boolean isCode(Object value) {
    return isShortText(value) && ((String) value).chars().noneMatch(Character::isWhitespace);
  }

  private static boolean isWholeNumber(Object value) {
    return (value instanceof Integer || value instanceof Long) && ((Number) value).longValue() >= 0;
  }
}
