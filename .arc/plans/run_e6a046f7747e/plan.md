summary: |
  Add comments to a defect record. A team member opens /defects/:id, reads the comments of that defect only (oldest first, each with author name and written-at time) and posts a new one. An empty post is refused with "Comment is empty". Closed defects accept comments. A team that does not own the defect's product gets a 404 from the API and a no-access page in the web app, for both the record and its comments. No defect, team or product model exists in the repo yet, so this plan builds the minimum of it (Defect, DefectComment, Team with products, Employee.teamId) end to end: entities, endpoints, permissions, audit, the web page with all five states, and unit, e2e and Playwright tests.
scope:
  - files:
      - services/api/src/defects/defect.entity.ts
      - services/api/src/defects/defect-comment.entity.ts
      - services/api/src/defects/team.entity.ts
      - services/api/src/employees/employee.entity.ts
    description: 'Defect, DefectComment and Team entities, plus a nullable Employee.teamId.'
    rationale: |
      Data model. Defect (id, number unique, title, product, status, severity, component, environment, reporterName, ownerName, createdAt), DefectComment (id, defectId indexed, authorUserId, authorName snapshot, body text, createdAt), Team (id, name, products text[]) and a nullable Employee.teamId. Registered through autoLoadEntities, with no tenant column (ADR-0030).
  - files:
      - services/api/src/defects/comment-input.ts
      - services/api/src/defects/comment-input.spec.ts
    description: 'Comment body parser that refuses an empty post, with its spec.'
    rationale: |
      parseCommentBody(input: unknown): string trims the text and throws BadRequestException({ code: 'comment_empty' }) when it is missing, not a string or blank. Covers AC7 on the server, so the rule does not rely on the browser.
  - files:
      - services/api/src/defects/defects.service.ts
      - services/api/src/defects/defects.service.spec.ts
      - services/api/src/defects/defect-record.ts
    description: 'Service that reads a defect with its comments and adds a comment, enforcing team-to-product visibility.'
    rationale: |
      getRecord(defectId, actor) returns the defect plus its comments oldest first. addComment(defectId, body, actor) inserts the comment and its audit entry in one dataSource.transaction (ADR-0028) and snapshots authorName from Employee.displayName. A shared helper loads the defect and checks its product is in the actor's team products. An unknown defect and an unowned one both give 404 defect_not_found, so existence is not leaked. There is no status check, so Closed defects accept comments.
  - files:
      - services/api/src/defects/defects.controller.ts
      - services/api/src/defects/defects.module.ts
      - services/api/src/access/permissions.ts
      - services/api/src/access/permissions.spec.ts
      - services/api/src/app/app.module.ts
    description: 'Two guarded endpoints, the module, and the defects:read and defects:comment actions.'
    rationale: |
      GET /defects/:id needs defects:read and POST /defects/:id/comments needs defects:comment, both under SessionGuard and PermissionGuard (ADR-0043), and the POST also under ReadOnlyGuard. The two new actions are granted to the existing roles; mapping QA, developer and triager onto them stays with Access and Roles. The module is imported in app.module.ts.
  - files:
      - services/api/test/defects.e2e-spec.ts
    description: 'API end-to-end spec for the comment journey and cross-team isolation.'
    rationale: |
      End-to-end API spec for posting, reading, author, time, two comments, isolation between defects, cross-team 404, the empty refusal and a Closed defect. It creates its own defects and teams, with no prototype sample data.
  - files:
      - apps/web/src/defects/defectsClient.ts
      - apps/web/src/defects/defectRules.ts
      - apps/web/src/defects/defectRules.test.ts
    description: 'Web API client and pure formatting rules with their tests.'
    rationale: |
      A client that calls the API directly (ADR-0031, ADR-0042) with getDefect and postComment, in the style of expensesClient. defectRules holds STATUS_PATH (New, Triaged, In Progress, Fixed, Verified, Closed), formatWhen (UTC, "9 Dec 2026, 14:05 UTC"), initials and isBlank, read from the prototype's initials() and when() functions.
  - files:
      - apps/web/src/defects/DefectRecordPage.tsx
      - apps/web/src/defects/DefectRecordPage.test.tsx
      - apps/web/src/defects/defects.css
      - apps/web/src/employees/Icon.tsx
    description: 'Defect record page with comment list, composer and all five states, plus its stylesheet and test.'
    rationale: |
      The page, built from the approved prototype (designs/TESTING-BROWN-17-STORY-041/TESTING-BROWN-17-STORY-041-design.html). Layout read there: a sticky .record-head (crumbs, .record-title, Status badge, .path stepper) over .body-grid with a Comments .card on the left (.comments list, then .composer) and a Details .card with dl.facts on the right. The prototype's "Prototype controls" picker and its sample data are not built. Classes already loaded by the app and reused: .card, .card-title, .badge, .btn, .btn-primary, .btn-secondary, .field, .field-label, .field-hint, .field-error, .textarea, .is-invalid, .alert, .alert-info, .empty-state, .skeleton, .toast and .stack from design-system/prototype-utils.css (imported in index.css), and .muted, .mono and .facts from employees/records.css. The prototype defines the rest inline, so defects.css defines them on tokens only: .record-head, .record-title, .crumbs, .body-grid (one column under 900px), .path and .path li, .s-badge with .s-new .s-triaged .s-inprogress .s-fixed .s-verified .s-closed, .comments, .comment, .avatar, .comment-meta, .comment-author, .comment-time, .comment-body, .comment.is-new, .composer, .note, .empty-card and .visually-hidden. Tokens used, all in design-system/tokens.json: color-bg, color-bg-inset, color-border, color-border-strong, color-fg, color-fg-muted, color-primary, color-primary-subtle, color-info, color-info-subtle, color-warning, color-warning-subtle, color-accent, color-accent-subtle, color-success, color-success-subtle, space-1 to space-5, radius-md, radius-full, font-size-xs, font-size-sm, font-size-lg and font-weight-semibold. Icon.tsx already has info, alert and check, so it needs no new icon; it is listed only if the page needs a change there. States read in the prototype: loading (skeleton lines and "Loading defect and its comments…"), error ("Defect could not be loaded" with Try again), no-access ("This defect is not available to your team"), default, and empty ("No comments on this defect yet."). A refused post shows the .field-error "Comment is empty. Write something before posting." with aria-invalid and focus on the textarea. Posting disables the button ("Posting…") and then shows the toast "Comment posted on <number>" and a polite live announcement. Closed defects show the alert-info note "This defect is Closed. You can still comment on it." The hint reads "Posting as <name>. Visible to every team that owns this product."
  - files:
      - apps/web/src/App.tsx
      - apps/web/src/main.tsx
    description: 'Route for /defects/:id and the defects.css import.'
    rationale: |
      Add the /defects/:id path under Records in App.tsx and import ./defects/defects.css in main.tsx next to the other feature stylesheets, so every class the page names is defined in a loaded stylesheet.
  - files:
      - apps/web/e2e/defects.spec.ts
    description: 'Playwright journey for refusing an empty comment and posting a real one.'
    rationale: |
      Playwright journey with the API routes mocked, as in e2e/expenses.spec.ts.
tests:
  - 'comment-input.spec.ts: parseCommentBody("   ") throws BadRequestException whose response.code is "comment_empty"; parseCommentBody(undefined) and parseCommentBody(42) throw the same; parseCommentBody("  hello ") returns "hello" (AC7)'
  - 'defects.service.spec.ts: after addComment("d1", "Looks fixed", actor), getRecord("d1", actor).comments has length 1 with body "Looks fixed" (AC1)'
  - 'defects.service.spec.ts: the stored comment has authorName "Dana Okafor" (the actor employee displayName) and createdAt equal to the injected clock time (AC2, AC3)'
  - 'defects.service.spec.ts: after two addComment calls getRecord returns both, oldest first (AC4)'
  - 'defects.service.spec.ts: a comment added to d1 is absent from getRecord("d2", actor).comments (AC5)'
  - 'defects.service.spec.ts: addComment on a defect with status "Closed" succeeds and returns the comment (AC8)'
  - 'defects.service.spec.ts: addComment writes one audit entry with action "create" in the same transaction; when the audit write fails no comment row exists (ADR-0028)'
  - 'defects.service.spec.ts: with a team owning only ["Records"], getRecord and addComment on a "Payroll" defect both throw NotFoundException with code "defect_not_found", and nothing is inserted; an unknown id throws the identical error; an actor with no team sees no defect (AC6)'
  - 'permissions.spec.ts: can(actor, "defects:read") and can(actor, "defects:comment") are true for the roles granted them; a read-only session is refused defects:comment'
  - 'defects.e2e-spec.ts: POST /defects/:id/comments with { body: "Hi" } returns 201 and GET /defects/:id lists it with authorName and an ISO createdAt (AC1-3)'
  - 'defects.e2e-spec.ts: POST with { body: "  " } returns 400 with code "comment_empty" and GET still lists the same comments (AC7)'
  - 'defects.e2e-spec.ts: a user whose team owns only product Y gets 404 "defect_not_found" for GET and POST on a product X defect and the comments never appear in any response (AC6)'
  - 'defects.e2e-spec.ts: a comment on defect A is not in the GET response of defect B; two comments on A are both listed (AC4, AC5); POST on a Closed defect returns 201 (AC8); a request without a session returns 401'
  - 'defectRules.test.ts: formatWhen("2026-12-09T14:05:00Z") equals "9 Dec 2026, 14:05 UTC"; initials("Priya Nair") equals "PN"; isBlank("  \n") is true and isBlank("a") is false'
  - 'DefectRecordPage.test.tsx: each comment renders its author name and a <time> element with a datetime attribute; two comments render as two list items in API order (AC2-4)'
  - 'DefectRecordPage.test.tsx: submitting a blank textarea shows "Comment is empty. Write something before posting.", sets aria-invalid="true" and makes no postComment call (AC7)'
  - 'DefectRecordPage.test.tsx: a successful post appends the comment and shows the toast "Comment posted on DEF-1042" (AC1)'
  - 'DefectRecordPage.test.tsx: a 404 defect_not_found response renders "This defect is not available to your team" and no comment text (AC6)'
  - 'DefectRecordPage.test.tsx: a Closed defect shows "This defect is Closed. You can still comment on it." and the "Post comment" button is enabled (AC8); an empty list shows "No comments on this defect yet."; a failed load shows "Defect could not be loaded" and "Try again" refetches'
  - 'defects.spec.ts (Playwright): open /defects/d1, click "Post comment" on an empty field and see "Comment is empty"; fill "Retested on staging", post, and see that text with the author name and "UTC" in the comment list (AC1-3, AC7)'
assumptions_or_open_questions:
  - 'The visibility rule is team to product, per the settled decision that each team sees only its own product defects.'
  - 'Comments are plain text, listed oldest first, with no mentions, alerts, edit or delete, as scoped out.'
  - 'A no-access defect is a 404 so its existence is not revealed; the web page maps it to the no-access state.'
  - 'Times are shown in UTC, as the prototype does.'
decisions:
  - decision: 'Build the minimum Defect, DefectComment and Team model in this story.'
    rationale: 'No defect, team or product code exists in the repo, and comments cannot work without them.'
    alternatives:
      - 'Wait for the defect status story and Access and Roles'
      - 'Stub the model in tests only'
    durable: true
    scope: services/api/src/defects
    status: proposed
    evidence:
      - 'Glob of services/api/src and apps/web/src finds no defect or team files'
  - decision: 'Check product ownership in the service and return 404 for unowned and unknown defects alike.'
    rationale: 'PermissionGuard only handles employee-record targets, and a 404 does not reveal that the defect exists.'
    alternatives:
      - 'Extend PermissionGuard with a defect target'
      - 'Return 403'
    durable: true
    scope: services/api/src/defects/defects.service.ts
    status: follows
    evidence:
      - 'services/api/src/access/permission.guard.ts handles employee targets only'
    follows_adr:
      - ADR-0043
  - decision: 'Write the comment and its audit entry in one transaction.'
    rationale: 'Binding architecture rule.'
    alternatives:
      - 'Audit afterwards'
    durable: true
    scope: services/api/src/defects/defects.service.ts
    status: follows
    evidence:
      - 'services/api/src/expenses/expenses.service.ts uses the same transaction and audit pattern'
    follows_adr:
      - ADR-0028
  - decision: 'Store authorName as a snapshot on the comment.'
    rationale: 'The comment keeps showing who wrote it if the employee record is later renamed.'
    alternatives:
      - 'Join Employee at read time'
    durable: false
    scope: services/api/src/defects/defect-comment.entity.ts
    status: proposed
    evidence: []
  - decision: 'The web page calls the API directly with no new proxy.'
    rationale: 'Binding architecture rule.'
    alternatives:
      - 'A backend-for-frontend'
    durable: true
    scope: apps/web/src/defects/defectsClient.ts
    status: follows
    evidence:
      - 'apps/web/src/expenses/expensesClient.ts calls the API directly'
    follows_adr:
      - ADR-0042
open_questions:
  - question: 'The Defect, Team and team-ownership model is not in the repo. Build the minimum here, or wait for the defect status story and Access and Roles?'
    options:
      - 'Build the minimum model here'
      - 'Wait for the other stories'
    recommendation: 'Build the minimum model here'
    rationale: 'Comments cannot be tested or used without a defect to attach to and a team to scope it.'
    durable: true
  - question: 'How are the QA, developer and triager roles mapped onto defects:read and defects:comment?'
    options:
      - 'Grant both actions to every existing role for now'
      - 'Decide the mapping in this story'
    recommendation: 'Grant both actions to every existing role for now'
    rationale: 'Only verify, close and reopen are limited to QA, and comments are not among them.'
    durable: true
estimated_points: 5
package_dependencies: []
notes: |
  ### Data & rollout
  Three new tables (defects, defect_comments, teams) and one nullable column (employees.teamId), all additive. The repo has no migration framework and TypeORM synchronize runs in non-production only, so how the production schema is created is not known and needs an owner. Nothing is backfilled. Nothing here creates defects, teams or their products, so tests create their own rows and no prototype sample data is used as a fixture. Retention of defect records, attachments and change history is still open project-wide, and comments follow whatever is decided.

  ```mermaid
  flowchart LR
    Page[DefectRecordPage] --> Client[defectsClient]
    Client --> API[DefectsController]
    API --> Guards[Session, ReadOnly and Permission guards]
    Guards --> Svc[DefectsService]
    Svc --> Own{Team owns product?}
    Own -- no --> NF[404 defect_not_found]
    Own -- yes --> DB[(defects, defect_comments, audit)]
  ```
review_focus: |
  The ownership check runs before any comment is read or written, on both endpoints. The comment and its audit entry share one transaction. defects.css uses only tokens from design-system/tokens.json and defines every class it names.
