package io.github.ki1ian.aegis.stream;

/** As many pages follow the live stream as the server allows. */
public class TooManyViewersException extends RuntimeException {

  TooManyViewersException(int limit) {
    super("Already " + limit + " pages are open. MAX_VIEWERS in .env can allow more.");
  }
}
