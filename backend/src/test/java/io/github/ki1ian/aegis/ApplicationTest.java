package io.github.ki1ian.aegis;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Import;

/** Smoke test: the Spring application starts with its default configuration. */
@SpringBootTest
@Import(TestDatabase.class)
@Tag("database")
class ApplicationTest {

  @Autowired private ApplicationContext context;

  @Test
  void contextStarts() {
    assertThat(context).isNotNull();
  }
}
