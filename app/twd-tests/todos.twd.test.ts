import { twd, userEvent, screenDom, expect } from "twd-js";
import { describe, it, beforeEach, afterEach } from "twd-js/runner";
import todos from "./mocks/todos.json";
import { resetClient } from "./reset";

// Every request is mocked here, and the mocks are checked against
// contracts/todos-3.0.json. todosBackend.twd.test.ts uses the real server.
describe("Todos page (mocked API)", () => {
  const mockList = (response: typeof todos) =>
    twd.mockRequest("getTodos", { method: "GET", url: "/api/todos", response, status: 200 });

  const serverError = (url: string) => ({
    error: true,
    url,
    statusCode: 500,
    statusMessage: "Server Error",
    message: "The database is locked",
  });

  beforeEach(resetClient);

  afterEach(() => {
    twd.clearRequestMockRules();
  });

  it("should list the todos with their status", async () => {
    await mockList(todos);
    await twd.visit("/todos");

    const items = await screenDom.findAllByRole("listitem");
    expect(items).to.have.length(3);
    twd.should(items[0]!, "contain.text", "Write the release notes");
    twd.should(items[0]!, "contain.text", "Active");
    twd.should(items[2]!, "contain.text", "Send the invoice");
    twd.should(items[2]!, "contain.text", "Done");
  });

  it("should say when there are no todos", async () => {
    await mockList([]);
    await twd.visit("/todos");

    twd.should(await screenDom.findByText("Nothing here yet. Add your first todo above."), "be.visible");
    expect(screenDom.queryByRole("list")).to.equal(null);
  });

  it("should create a todo", async () => {
    const created = { id: 4, title: "Buy milk", done: false, assignee: null, createdAt: "2026-03-13 10:00:00" };
    await mockList(todos);
    await twd.mockRequest("createTodo", {
      method: "POST",
      url: "/api/todos",
      response: created,
      status: 201,
    });
    await twd.visit("/todos");

    const input = await screenDom.findByRole("textbox", { name: "New todo" });
    await userEvent.type(input, "  Buy milk ");
    // The page loads the list again after a create, so this is what it gets.
    await mockList([created, ...todos]);
    await userEvent.click(await screenDom.findByRole("button", { name: "Add" }));

    const { request } = await twd.waitForRequest("createTodo");
    expect(request).to.deep.equal({ title: "Buy milk" });
    twd.should(await screenDom.findByText("Buy milk"), "be.visible");
    twd.should(input, "have.value", "");
  });

  it("should keep the text and show the reason when a create fails", async () => {
    await mockList(todos);
    await twd.mockRequest("createTodo", {
      method: "POST",
      url: "/api/todos",
      response: serverError("/api/todos"),
      status: 500,
    });
    await twd.visit("/todos");

    const input = await screenDom.findByRole("textbox", { name: "New todo" });
    await userEvent.type(input, "Buy milk");
    await userEvent.click(await screenDom.findByRole("button", { name: "Add" }));

    twd.should(await screenDom.findByRole("alert"), "have.text", "The database is locked");
    twd.should(input, "have.value", "Buy milk");
  });

  it("should delete a todo", async () => {
    await mockList(todos);
    await twd.mockRequest("deleteTodo", {
      method: "DELETE",
      url: "/api/todos/2",
      response: { success: true },
      status: 200,
    });
    await twd.visit("/todos");

    const button = await screenDom.findByRole("button", { name: "Delete Book the meeting room" });
    await mockList(todos.filter((todo) => todo.id !== 2));
    await userEvent.click(button);

    await twd.waitForRequest("deleteTodo");
    await twd.waitFor(() => expect(screenDom.queryByText("Book the meeting room")).to.equal(null));
    expect(await screenDom.findAllByRole("listitem")).to.have.length(2);
  });

  it("should offer to try again when the list does not load", async () => {
    await twd.mockRequest("getTodos", {
      method: "GET",
      url: "/api/todos",
      response: serverError("/api/todos"),
      status: 500,
    });
    await twd.visit("/todos");

    twd.should(await screenDom.findByRole("alert"), "contain.text", "Could not load the todos.");
    await mockList(todos);
    await userEvent.click(await screenDom.findByRole("button", { name: "Try again" }));

    twd.should(await screenDom.findByText("Send the invoice"), "be.visible");
    expect(screenDom.queryByRole("alert")).to.equal(null);
  });
});
