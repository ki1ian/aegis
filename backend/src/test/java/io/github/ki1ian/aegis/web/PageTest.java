package io.github.ki1ian.aegis.web;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.ki1ian.aegis.TestDatabase;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

/** The server delivers the page, here a stand-in from {@code src/test/resources/static}. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@Tag("database")
class PageTest {

  @Autowired private MockMvc mvc;

  @Test
  void showsThePageAtTheRoot() throws Exception {
    mvc.perform(get("/")).andExpect(status().isOk()).andExpect(forwardedUrl("index.html"));
  }

  @Test
  void aBrowserAsksForThePageEachTime() throws Exception {
    mvc.perform(get("/index.html"))
        .andExpect(status().isOk())
        .andExpect(content().string(containsString("stand-in for the page")))
        .andExpect(header().string("Cache-Control", "no-cache"))
        // In the image, the date is the same for every version of the page.
        .andExpect(header().doesNotExist("Last-Modified"));
  }

  @Test
  void aBrowserKeepsFilesThatNeverChange() throws Exception {
    mvc.perform(get("/assets/index-1a2b3c.js"))
        .andExpect(status().isOk())
        .andExpect(header().string("Cache-Control", "max-age=31536000, public, immutable"));
  }
}
