import assert from "node:assert/strict";
import { buildSongQuery } from "../src/lib/youtube/query.ts";

assert.equal(buildSongQuery("Buwan"), "Buwan karaoke");
assert.equal(buildSongQuery("Buwan"), buildSongQuery("Buwan karaoke"));
for (const term of ["KARAOKE", "karaoke", "Minus One", "minus-one", "minus 1", "minus1", "instrumental", "Instrumental"]) {
  const query = "Buwan " + term;
  assert.equal(buildSongQuery(query), query);
}
assert.equal(buildSongQuery("Instrumentalist"), "Instrumentalist karaoke");
console.log("Song query tests passed");
