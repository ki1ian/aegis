package io.github.ki1ian.aegis;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;

/** Smoke test: the Spring application starts with its default configuration. */
@SpringBootTest
class ApplicationTest {

  @Autowired private ApplicationContext context;

  @Test
  void contextStarts() {
    assertThat(context).isNotNull();
  }
}
