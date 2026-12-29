import { twd } from "twd-js";
import { clearNuxtData, clearNuxtState } from "#imports";

/** Run it in every beforeEach: no mock rules, no useFetch data and no useState from the previous test. */
export function resetClient() {
  twd.clearRequestMockRules();
  clearNuxtData();
  clearNuxtState();
}
