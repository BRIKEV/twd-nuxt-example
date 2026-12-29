import { twd, userEvent, screenDom, expect } from "twd-js";
import { describe, it, beforeEach, afterEach } from "twd-js/runner";
import todos from "./mocks/todos.json";
import { resetClient } from "./reset";

const [notes, room, invoice] = todos as [Todo, Todo, Todo];
type Todo = Omit<(typeof todos)[number], "assignee"> & { assignee: string | null };

describe("Todo tabs, search and details", () => {
  const mockList = (response: Todo[]) =>
    twd.mockRequest("getTodos", { method: "GET", url: "/api/todos", response, status: 200 });

  beforeEach(async () => {
    resetClient();
    await mockList([notes, room, invoice]);
  });

  afterEach(() => {
    twd.clearRequestMockRules();
  });

  it("should filter the todos with the tabs and the search", async () => {
    await twd.visit("/todos");

    twd.should(await screenDom.findByRole("tab", { name: "All 3" }), "have.attr", "aria-selected", "true");
    await userEvent.click(await screenDom.findByRole("tab", { name: "Active 2" }));
    await twd.url().should("contain.url", "status=active");
    await twd.waitFor(() => expect(screenDom.getAllByRole("listitem")).to.have.length(2));
    expect(screenDom.queryByText("Send the invoice")).to.equal(null);

    // The counts follow the search.
    await userEvent.type(await screenDom.findByRole("searchbox", { name: "Search todos" }), "invoice");
    twd.should(await screenDom.findByText('No todos match "invoice" here.'), "be.visible");
    await screenDom.findByRole("tab", { name: "Active 0" });

    await userEvent.click(await screenDom.findByRole("tab", { name: "Done 1" }));
    twd.should(await screenDom.findByText("Send the invoice"), "be.visible");
  });

  it("should change the status and the assignee in the details panel", async () => {
    const saved = { ...notes, done: true, assignee: "Priya" };
    await twd.mockRequest("updateTodo", {
      method: "PATCH",
      url: "/api/todos/3",
      response: saved,
      status: 200,
    });
    await twd.visit("/todos");

    await userEvent.click(await screenDom.findByRole("button", { name: "Open Write the release notes" }));
    await userEvent.click(await screenDom.findByRole("radio", { name: "Done" }));
    await userEvent.selectOptions(await screenDom.findByRole("combobox", { name: "Assignee" }), "Priya");
    // The page loads the list again after a save, so this is what it gets.
    await mockList([saved, room, invoice]);
    await userEvent.click(await screenDom.findByRole("button", { name: "Save changes" }));

    const { request } = await twd.waitForRequest("updateTodo");
    expect(request).to.deep.equal({ title: "Write the release notes", done: true, assignee: "Priya" });
    twd.should(await screenDom.findByText("Saved"), "be.visible");
    await screenDom.findByRole("tab", { name: "Active 1" });
    await userEvent.click(await screenDom.findByRole("tab", { name: "Done 2" }));
    twd.should(await screenDom.findByRole("button", { name: "Open Write the release notes" }), "be.visible");
  });

  it("should keep the changes and let me retry when a save fails", async () => {
    await twd.mockRequest("updateTodo", {
      method: "PATCH",
      url: "/api/todos/2",
      response: {
        error: true,
        url: "/api/todos/2",
        statusCode: 500,
        statusMessage: "Server Error",
        message: "The database is locked",
      },
      status: 500,
    });
    await twd.visit("/todos");

    await userEvent.click(await screenDom.findByRole("button", { name: "Open Book the meeting room" }));
    const assignee = await screenDom.findByRole("combobox", { name: "Assignee" });
    await userEvent.selectOptions(assignee, "Tom");
    await userEvent.click(await screenDom.findByRole("button", { name: "Save changes" }));

    twd.should(
      await screenDom.findByRole("alert"),
      "have.text",
      "Could not save the changes. The database is locked",
    );
    twd.should(assignee, "have.value", "Tom");
    twd.should(await screenDom.findByText("Lucas", { selector: "span" }), "be.visible");

    const saved = { ...room, assignee: "Tom" };
    await twd.mockRequest("updateTodo", {
      method: "PATCH",
      url: "/api/todos/2",
      response: saved,
      status: 200,
    });
    await mockList([notes, saved, invoice]);
    await userEvent.click(await screenDom.findByRole("button", { name: "Save changes" }));

    twd.should(await screenDom.findByText("Saved"), "be.visible");
    twd.should(await screenDom.findByText("Tom", { selector: "span" }), "be.visible");
    expect(screenDom.queryByRole("alert")).to.equal(null);
  });

  it("should ask for a title before it saves", async () => {
    await twd.mockRequest("updateTodo", {
      method: "PATCH",
      url: "/api/todos/1",
      response: { ...invoice, title: "Send the invoice again" },
      status: 200,
    });
    await twd.visit("/todos?status=done");

    await userEvent.click(await screenDom.findByRole("button", { name: "Open Send the invoice" }));
    const title = await screenDom.findByRole("textbox", { name: "Title" });
    await userEvent.clear(title);
    await userEvent.click(await screenDom.findByRole("button", { name: "Save changes" }));

    twd.should(await screenDom.findByText("Enter a title."), "be.visible");
    twd.should(title, "have.attr", "aria-invalid", "true");
    twd.should(title, "be.focused");
    expect(twd.getRequestCount("updateTodo")).to.equal(0);

    await mockList([notes, room, { ...invoice, title: "Send the invoice again" }]);
    await userEvent.type(title, "Send the invoice again");
    await userEvent.click(await screenDom.findByRole("button", { name: "Save changes" }));

    const { request } = await twd.waitForRequest("updateTodo");
    expect(request).to.deep.equal({ title: "Send the invoice again", done: true, assignee: "Ana" });
    twd.should(await screenDom.findByText("Send the invoice again"), "be.visible");
  });
});
