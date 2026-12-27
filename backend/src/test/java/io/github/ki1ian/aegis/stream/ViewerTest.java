package io.github.ki1ian.aegis.stream;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ViewerTest {

  @Test
  void aViewerThatIsTooFarBehindIsDisconnected() {
    Viewer viewer = new Viewer(); // Not started, so nothing leaves the queue.

    for (int i = 0; i < 20; i++) {
      viewer.send("update", "{}");
    }
    assertThat(viewer.isOpen()).isTrue();

    viewer.send("update", "{}");
    assertThat(viewer.isOpen()).isFalse();
  }
}
