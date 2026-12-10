Angular Frontend Developer — Practical Assignment
Figma: Figma
1. Objective
Build a small Task & Project Tracker application in Angular that demonstrates your ability to structure a
real-world app, manage state, consume APIs, and write clean, testable code. This assignment is designed
to evaluate skills expected at the mid-level: component architecture, RxJS, reactive forms, routing, and
basic testing — not just "can you make it work," but "would this be maintainable on a real team."
2. Tech Stack Requirements
• Angular (v16+ recommended, standalone components allowed but not required)
• TypeScript (strict mode preferred)
• RxJS for async/state handling
• Angular Reactive Forms
• Angular Router
• Styling: plain CSS/SCSS or a UI library of your choice (Angular Material, PrimeNG, Tailwind, etc.) —
your choice should be justified in the README
• HttpClient for API calls (a public mock API is fine — see Section 4)
• Unit tests with Jasmine/Karma (or Jest if you prefer and can configure it)
3. Functional Requirements
3.1 Project List View
• Derive the project list from the API by fetching todos with only the fields you need, e.g. GET
/todos?limit=0&select=userId,completed (this returns all 150 records with a trimmed
payload) — group the results client-side by userId since this is a small, one-time metadata call, not
the large list you'll paginate later.
• Display each project (e.g., "Project — User 26") with a derived status and task count.
• Clicking a project navigates to its detail view (/projects/:userId).
3.2 Project Detail View — Server-Side Pagination & Filtering
This is the core of the assignment — the task list inside a project must be server-driven, not
fetched-in-full-then-sliced client-side:
• Fetch this project's tasks directly from the server using GET
/todos/user/:userId?limit={n}&skip={n} — this is the API's actual server-side
filter-by-project endpoint. Do not fetch all 150 todos and filter by userId in the browser.
• Implement pagination controls (Next/Previous, or page numbers) that update the skip query
param and re-issue the HTTP request for each page — use the total value in the response to know
when you've reached the last page. Changing pages should trigger a new network request, visible
in the browser dev tools.
• Allow adding a new task via a reactive form with validation:
◦ Task title (required, min 3 characters)
◦ Due date (required, must not be in the past)
◦ Priority (Low, Medium, High)
• Allow marking a task as complete/incomplete (toggle).
• Allow deleting a task (with a confirmation step of your choice — dialog, inline confirm, etc.).
Note on scope: DummyJSON's /todos endpoint does not support server-side filtering by status or
free-text search (unlike /products/search). If you'd like to add a status filter or search box as a
nice-to-have, apply it only to the currently-loaded page of results and call this out clearly in your
README as a client-side convenience layered on top of the server-side pagination — don't present it
as if it were a server-side filter.
3.3 Dashboard/Summary View (default route /)
• Show aggregate stats: total projects, total tasks, tasks completed vs. pending.
• This data should be derived reactively from the same underlying data source used by the other
views (i.e., don't just hardcode duplicate numbers — use RxJS operators to compute it).
3.4 Reusable Components (DRY — no duplicated code)
A core expectation of this assignment: wherever the same UI or logic appears more than once, it must
be extracted into a single, unique, reusable component rather than copy-pasted. We will actively look
for duplicated markup, styles, or logic across your views — repeated code is treated as a negative signal.
If you find yourself writing the same template block, the same styling, or the same piece of logic a
second time, that is the trigger to pull it into one shared component (or a shared service/pipe/directive
where a component doesn't fit) and reuse it everywhere it's needed.
Identify at least 2–3 pieces of UI that repeat across views and build each as a single standalone
component used in every place it appears. Likely candidates:
• A status/priority badge component (one component, driven by an input — used in both the
project list and the task list, not re-implemented per view)
• A task item/card component (used in the project detail view, and reusable if you add a "recent
tasks" widget elsewhere)
• A generic confirmation dialog, loading spinner, or pagination control component (each written
once, reused across every screen that needs it)
Note: These components should be self-contained and configurable — accept data via @Input() (or
input() signals) and communicate back via @Output() (or output())/events — and must not be
tightly coupled to a specific parent's service or state, so the same component can be dropped into
any view. This is one of the areas we specifically evaluate: a candidate who eliminates duplication
through well-factored, reusable components demonstrates the production-ready Angular judgement
we expect at the 3-year level.
3.5 Loading & Error States
• Show a loading indicator while data is being fetched.
• Show a meaningful error state if a request fails (you can simulate this — e.g., a button to "simulate
API failure").
4. Tricky Edge Cases (Required)
These aren't extra features — they're deliberate integration gotchas tied to how DummyJSON actually
behaves. We're evaluating whether you notice and correctly handle them, not just whether the happy
path works.
4.1 Duplicate-ID Trap on Create
POST /todos/add doesn't persist anything server-side — it returns the same next id (e.g., 151) on every
single call, since DummyJSON isn't tracking real state. If your code trusts that returned id as the key for
local state, creating a second task will silently overwrite the first one in your store.
Requirement: Generate your own unique local ID for each new task (e.g., a client-side UUID or a counter
independent of the API's response) rather than keying local state off the ID the API returns. Creating
multiple tasks in one session must result in distinct, non-colliding entries.
4.2 Race Condition on Pagination / Project Switching
If a user clicks "Next page" or switches projects rapidly, multiple HTTP requests fire and their responses
can resolve out of order — the UI could end up showing a stale response that arrived late.
Requirement: Build the fetch pipeline so that only the response to the most recent request is ever
rendered — correct use of RxJS switchMap (not mergeMap, and not a manual "latest request wins" flag)
on the page/project-change stream. We will test this by rapidly clicking through pages and projects
during review.
4.3 Optimistic Update with Rollback
When toggling a task's completion or deleting a task, the UI should update immediately rather than
waiting on the round trip. But since these are real HTTP calls that can fail, a failure must not leave the UI
in a wrong, unrecovered state.
Requirement: Apply the change optimistically, then roll back to the prior state and show an error
message if the request fails. To make this demonstrable, add a way to deterministically trigger a failure
— for example, wire a "simulate failure" toggle that points the request at one of DummyJSON's HTTP
mock endpoints (e.g., https://dummyjson.com/http/500) instead of the real one.
4.4 Pagination Boundary Edge Cases
Pagination logic often breaks quietly at the edges.
Requirement: Correctly handle: (a) the last page, where skip + limit >= total — the "Next" control
must disable rather than requesting an empty page; (b) a project with fewer tasks than one page size —
pagination controls should reflect there's only one page, not render broken controls; (c) a project with
zero tasks — show a clear empty state rather than a blank list or a broken pager.
5. Data Source — DummyJSON Todos API
Use the free, no-auth-required DummyJSON Todos API as your data source. Base URL:
https://dummyjson.com.
Since this API doesn't have a native "projects" concept, map it as follows:
• Each unique userId returned on a todo represents a Project (e.g., "Project — User 26"). Derive the
set of projects with a single trimmed metadata call (GET
/todos?limit=0&select=userId,completed), then group client-side — this is acceptable since
it's a small, one-time list-building call, not the large task list.
• Each todo object is a Task, with todo as the title and completed as its status. You'll need to extend
this locally with fields the API doesn't provide (e.g., priority, dueDate) since your Reactive Form
needs to submit them — that's expected; just handle it client-side.
If dummyjson.com is ever unreachable in your environment, fall back to a local Angular service backed by
a hardcoded array with simulated network delay (delay() in RxJS) — but the API integration should be
your primary implementation and submitted as such.
All HTTP access must go through a dedicated service layer (no HTTP calls directly in components).
6. API Integration Requirements
Implement the following against the live API using HttpClient:
Action Endpoint Notes
Derive project list (one-time) GET
/todos?limit=0&select=user
Id,completed
Fetch once, group by userId in
memory to build the project list —
small dataset, not paginated
Fetch a project's task list
(paginated, server-driven)
GET
/todos/user/:userId?limit=
{n}&skip={n}
This is the required server-side
filter + pagination call. Every page
change or project switch should
trigger a fresh request with
updated skip/userId — never
fetch everything and slice in the
browser
Fetch a single task GET /todos/:id Used if you support a task detail
view/deep link
Create a task POST /todos/add Body: { todo, completed,
userId }. The API returns a
simulated response (it does not
persist server-side) — merge the
returned object into your
local/service state so the UI reflects
the new task
Action Endpoint Notes
Update a task (e.g., toggle
complete)
PUT /todos/:id or PATCH
/todos/:id
Same simulation caveat — update
local state optimistically or on
response
Delete a task DELETE /todos/:id Same simulation caveat
Requirements around this integration:
• Since writes aren't actually persisted by DummyJSON, your service layer should treat the API
response as confirmation and reconcile it into a local state store (e.g., a BehaviorSubject/signal
holding the current task list) so that create/update/delete are reflected in the UI immediately and
consistently across views.
• Handle HTTP errors explicitly (e.g., via catchError) and surface a user-facing error state — don't
let a failed request fail silently or crash the view.
• Show a loading indicator scoped to the specific request in flight (not a single global spinner
blocking the whole app).
• Use appropriate RxJS composition for the paginated fetch — e.g., turning page/project-change
events into a stream that feeds switchMap into the HTTP call, so a rapid page click cancels the
previous in-flight request rather than racing it.
• You do not need an interceptor, but adding one for centralized error handling or a loading indicator
is a welcome bonus.
7. Architecture & Code Quality Expectations
We're specifically looking for:
1. Component structure — clear separation between "smart" (container) and "dumb"
(presentational) components, with genuinely reusable components (see Section 3.4) rather than
copy-pasted markup across views.
2. State management — how you handle shared state across the dashboard/list/detail views. A
dedicated service with a BehaviorSubject/signal-based store is sufficient; a full NgRx setup is not
required but is a welcome bonus if you're comfortable with it.
3. RxJS usage — appropriate use of operators (map, switchMap, combineLatest, etc.) for the
server-driven pagination/project-switch flow, and correct subscription cleanup (async pipe
preferred, or takeUntil/DestroyRef).
4. Typing — meaningful interfaces/types for Project and Task; avoid any.
5. Routing — proper use of route params, and at least one route guard or resolver (e.g., prevent
navigating to a project detail page for a non-existent ID).
6. Forms — reactive forms with validation and clear user feedback on invalid input.
7. Testing — unit tests for at least:
◦ One service (data/state logic)
◦ One component (e.g., form validation logic or the dashboard's derived stats)
◦ At least one of the Section 4 edge cases (e.g., a test asserting two created tasks get distinct
local IDs, or that a failed update rolls back state)
8. Code style — consistent naming, small focused files, no dead code or leftover console logs.
8. What We're NOT Evaluating
• Visual design perfection (a clean, usable UI is enough — this isn't a design test)
• Backend implementation (mock/in-memory data is fine)
• Pixel-perfect responsiveness (basic responsiveness is a plus, not a requirement)
9. Submission
Please provide:
1. A link to a GitHub/GitLab repository — confirm access is granted (public, or invite added) before
sending the link, so we're not stuck waiting on a permissions request. Please make small, logical
commits rather than one giant commit, so we can see your process.
2. A README.md including:
◦ Setup/run instructions (npm install, ng serve, etc.)
◦ A short explanation of your architectural decisions (state management approach, styling
choice, any trade-offs made due to time constraints)
◦ Anything you'd improve with more time
3. A Loom (or similar) video walkthrough (2–3 minutes) of the app and your code.
4. A .env.example file at the repo root documenting all required environment variables (e.g., the
API base URL, if you've made it configurable). This assignment's API needs no auth key, so the file
may be short — include it anyway as a reflection of real-world project hygiene.
10. Bonus Points (Optional — Not Required)
Pick any that interest you; these are not expected at 3 years but show initiative:
• NgRx or Signals-based state management
• Lazy-loaded feature modules or standalone component lazy routes
• Drag-and-drop task reordering (e.g., Angular CDK)
• Accessibility considerations (keyboard nav, ARIA labels)