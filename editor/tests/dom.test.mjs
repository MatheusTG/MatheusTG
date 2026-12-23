import assert from "node:assert/strict";
import test from "node:test";

import { clock } from "../public/dom.js";

test("the clock only shows the hours when there are any", () => {
  assert.deepEqual([0, 9, 3599, 3600, 7325].map(clock), ["00:00", "00:09", "59:59", "1:00:00", "2:02:05"]);
});
