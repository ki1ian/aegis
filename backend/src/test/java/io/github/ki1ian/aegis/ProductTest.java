package io.github.ki1ian.aegis;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ProductTest {

  @Test
  void nameIsSet() {
    assertThat(Product.NAME).isNotBlank();
  }
}
