import { twd, userEvent, screenDom } from "twd-js";
import { describe, it, beforeEach } from "twd-js/runner";
import todos from "./mocks/todos.json";
import { resetClient } from "./reset";

describe("Home page", () => {
  beforeEach(resetClient);

  it("should open the todo list from the home page", async () => {
    await twd.mockRequest("getTodos", {
      method: "GET",
      url: "/api/todos",
      response: todos,
      status: 200,
    });
    await twd.visit("/");

    await userEvent.click(await screenDom.findByRole("link", { name: "Open the todo list" }));

    twd.should(await screenDom.findByRole("heading", { name: "Todos" }), "be.visible");
    await twd.waitForRequest("getTodos");
    await twd.url().should("contain.url", "/todos");
  });
});
