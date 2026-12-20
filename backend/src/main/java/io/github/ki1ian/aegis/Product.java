package io.github.ki1ian.aegis;

/**
 * The product's display name, kept in one place.
 *
 * <p>The name is not final yet. Anything shown to a user (logs, API docs, page titles) should read
 * it from here, so a rename touches this file instead of the whole codebase. The frontend keeps the
 * same value in {@code frontend/src/product.ts}.
 */
public final class Product {

  public static final String NAME = "Aegis";

  private Product() {}
}
