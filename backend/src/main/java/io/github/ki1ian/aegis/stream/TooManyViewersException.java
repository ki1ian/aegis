package io.github.ki1ian.aegis.stream;

public class TooManyViewersException extends RuntimeException {

  TooManyViewersException(int limit) {
    super("Already " + limit + " pages are open. MAX_VIEWERS in .env can allow more.");
  }
}
